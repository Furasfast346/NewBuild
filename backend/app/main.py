"""Точка входа FastAPI.

Все REST-маршруты начинаются с /api. В самом конце приложение отдаёт
собранный React-интерфейс, чтобы frontend и backend работали на одном домене.
"""

import csv
import io
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select, text
from sqlalchemy.orm import Session, joinedload

from app.config import APP_NAME, APP_VERSION, PROJECT_ROOT
from app.database import get_db
from app.models import PriceObservation, ResidentialComplex
from app.schemas import CompareQuery, CompareResult, ComplexOut, PriceObservationOut, RecommendationResult, StatsOut
from app.seed import initialize_database
from app.services import (
    build_recommendations,
    city_analytics,
    filter_complexes,
    get_complexes,
    latest_price,
    to_complex_dict,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Готовит базу при запуске. Если SQLite пуста — импортирует CSV."""
    inserted = initialize_database()
    print(f"NewBuild Intel: база готова, импортировано объектов: {inserted}")
    yield


app = FastAPI(
    title=APP_NAME,
    description=(
        "API исследования рынка новостроек бизнес- и премиум-класса. "
        "Содержит каталог, аналитику и детерминированный подбор ЖК."
    ),
    version=APP_VERSION,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)


@app.get("/api/health", tags=["Сервис"])
def health_check(db: Session = Depends(get_db)):
    """Проверяет не только процесс API, но и возможность выполнить запрос к SQLite."""
    db.execute(text("SELECT 1"))
    return {
        "status": "ok",
        "database": "ok",
        "service": "newbuild-intel",
        "version": APP_VERSION,
    }


@app.get("/api/complexes", response_model=list[ComplexOut], tags=["Каталог"])
def list_complexes(
    city: str | None = None,
    class_name: str | None = None,
    property_format: str | None = None,
    search: str | None = Query(default=None, max_length=120),
    sort_by: Literal["price_asc", "price_desc", "name"] = "price_asc",
    db: Session = Depends(get_db),
):
    """Возвращает каталог. Все фильтры необязательны и комбинируются."""
    items = filter_complexes(
        get_complexes(db), city=city, class_name=class_name,
        property_format=property_format, search=search,
    )
    data = [to_complex_dict(item) for item in items]
    if sort_by == "price_asc":
        data.sort(key=lambda row: row["price_rub_m2"])
    elif sort_by == "price_desc":
        data.sort(key=lambda row: row["price_rub_m2"], reverse=True)
    else:
        data.sort(key=lambda row: row["name"].casefold())
    return data


@app.get("/api/complexes/{complex_id}", response_model=ComplexOut, tags=["Каталог"])
def get_complex(complex_id: int, db: Session = Depends(get_db)):
    """Возвращает подробную карточку одного ЖК."""
    item = db.scalar(
        select(ResidentialComplex)
        .where(ResidentialComplex.id == complex_id)
        .options(joinedload(ResidentialComplex.price_observations))
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Жилой комплекс не найден")
    return to_complex_dict(item)


@app.get(
    "/api/complexes/{complex_id}/prices",
    response_model=list[PriceObservationOut],
    tags=["История цен"],
)
def get_complex_price_history(complex_id: int, db: Session = Depends(get_db)):
    """Возвращает историю цен конкретного ЖК от новых наблюдений к старым."""
    exists = db.scalar(
        select(ResidentialComplex.id).where(ResidentialComplex.id == complex_id)
    )
    if exists is None:
        raise HTTPException(status_code=404, detail="Жилой комплекс не найден")

    return list(
        db.scalars(
            select(PriceObservation)
            .where(PriceObservation.complex_id == complex_id)
            .order_by(PriceObservation.checked_on.desc(), PriceObservation.id.desc())
        ).all()
    )


@app.get("/api/stats", response_model=StatsOut, tags=["Аналитика"])
def get_stats(db: Session = Depends(get_db)):
    """Возвращает число объектов, городов и медианные цены."""
    items = get_complexes(db)
    city_data = city_analytics(items)
    dates = [
        latest_price(item).checked_on
        for item in items
        if latest_price(item) is not None
    ]
    return {
        "total_complexes": len(items),
        "total_cities": len({item.city for item in items}),
        "last_checked_on": max(dates) if dates else None,
        "cities": city_data,
    }


@app.get("/api/recommendations", response_model=RecommendationResult, tags=["Подбор"])
def recommend_complexes(
    city: str,
    budget_rub: int = Query(gt=0),
    area_sqm: float = Query(gt=0, le=1000),
    class_name: str | None = None,
    property_format: str | None = None,
    limit: int = Query(default=3, ge=1, le=10),
    db: Session = Depends(get_db),
):
    """Подбирает проекты по городу, бюджету, площади и необязательным фильтрам."""
    known_cities = {item.city for item in get_complexes(db)}
    if city not in known_cities:
        raise HTTPException(status_code=422, detail=f"Город не найден. Доступны: {', '.join(sorted(known_cities))}")
    return build_recommendations(
        get_complexes(db), city=city, budget_rub=budget_rub,
        area_sqm=area_sqm, class_name=class_name,
        property_format=property_format, limit=limit,
    )


@app.get("/api/analytics/prices", tags=["Аналитика"])
def get_price_chart_data(db: Session = Depends(get_db)):
    """Данные для диаграммы: медиана по городам и цена каждого проекта."""
    items = get_complexes(db)
    projects = [to_complex_dict(item) for item in items]
    return {"cities": city_analytics(items), "projects": projects}


@app.get("/api/export/complexes.csv", tags=["Экспорт"])
def export_catalog_csv(db: Session = Depends(get_db)):
    """Скачивает текущий каталог с источниками в CSV."""
    output = io.StringIO()
    fields = [
        "id", "city", "name", "developer", "district", "class_name", "property_format",
        "price_rub_m2", "reference_total_rub", "reference_area_sqm", "price_basis",
        "handover", "checked_on", "price_source_url", "source_snapshot",
        "details_url", "class_source_url", "notes",
    ]
    writer = csv.DictWriter(output, fieldnames=fields)
    writer.writeheader()
    for item in get_complexes(db):
        row = to_complex_dict(item)
        # Экспортируем только согласованный публичный набор полей.
        writer.writerow({field: row.get(field) for field in fields})
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue().encode("utf-8-sig")]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=newbuild_intel_catalog.csv"},
    )


@app.post("/api/compare", response_model=CompareResult, tags=["Подбор"])
def compare_complexes(query: CompareQuery, db: Session = Depends(get_db)):
    """Сравнивает выбранные ЖК при одинаковой площади и бюджете."""
    by_id = {item.id: item for item in get_complexes(db)}
    missing = [item_id for item_id in query.ids if item_id not in by_id]
    if missing:
        raise HTTPException(404, detail=f"ЖК не найдены: {missing}")
    rows = []
    for item_id in query.ids:
        item = to_complex_dict(by_id[item_id])
        total = round(item["price_rub_m2"] * query.area_sqm)
        rows.append({
            "complex": item,
            "estimated_total_rub": total,
            "budget_difference_rub": query.budget_rub - total,
            "within_budget": total <= query.budget_rub,
            "budget_usage_percent": round(total / query.budget_rub * 100, 1),
        })
    cheapest = min(rows, key=lambda row: row["estimated_total_rub"])
    return {
        "budget_rub": query.budget_rub,
        "area_sqm": query.area_sqm,
        "results": rows,
        "cheapest_id": cheapest["complex"]["id"],
    }


# Собранный Vite frontend. В режиме разработки React работает на отдельном порту,
# а в Docker/на хостинге FastAPI раздаёт готовые статические файлы.
FRONTEND_DIST = PROJECT_ROOT / "frontend" / "dist"
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="frontend-assets")

    @app.get("/{requested_path:path}", include_in_schema=False)
    def serve_frontend(requested_path: str):
        """Отдаёт файлы React и возвращает index.html для клиентских маршрутов."""
        # API-пути должны обрабатываться своими маршрутами, а не SPA fallback.
        if requested_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint не найден")
        candidate = (FRONTEND_DIST / requested_path).resolve()
        if candidate.is_relative_to(FRONTEND_DIST.resolve()) and candidate.is_file():
            return FileResponse(candidate)
        index_file = FRONTEND_DIST / "index.html"
        if index_file.exists():
            return FileResponse(index_file)
        raise HTTPException(status_code=404, detail="Файл не найден")
