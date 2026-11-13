"""Бизнес-логика: здесь живут фильтрация, аналитика и подбор ЖК."""

from statistics import median

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import PriceObservation, ResidentialComplex


def latest_price(complex_item: ResidentialComplex) -> PriceObservation | None:
    """Возвращает самое свежее ценовое наблюдение проекта."""
    observations = [item for item in complex_item.price_observations if item.is_current]
    if not observations:
        return None
    return max(observations, key=lambda item: (item.checked_on, item.id))


def get_complexes(db: Session) -> list[ResidentialComplex]:
    """Читает каталог вместе с ценами, чтобы не делать запрос на каждый ЖК."""
    statement = (
        select(ResidentialComplex)
        .options(joinedload(ResidentialComplex.price_observations))
        .order_by(ResidentialComplex.city, ResidentialComplex.name)
    )
    return list(db.scalars(statement).unique().all())


def to_complex_dict(item: ResidentialComplex) -> dict:
    """Формирует единый JSON-объект для списка, карточки и рекомендаций."""
    price = latest_price(item)
    if price is None:
        raise ValueError(f"У ЖК «{item.name}» отсутствует актуальная цена")
    return {
        "id": item.id,
        "city": item.city,
        "name": item.name,
        "developer": item.developer,
        "district": item.district,
        "class_name": item.class_name,
        "handover": item.handover,
        "property_format": item.property_format,
        "details_url": item.details_url,
        "class_source_url": item.class_source_url,
        "notes": item.notes,
        "price_rub_m2": price.price_rub_m2,
        "reference_total_rub": price.reference_total_rub,
        "reference_area_sqm": price.reference_area_sqm,
        "price_basis": price.price_basis,
        "price_source_url": price.source_url,
        "source_snapshot": price.source_snapshot,
        "checked_on": price.checked_on,
    }


def filter_complexes(
    items: list[ResidentialComplex],
    *,
    city: str | None = None,
    class_name: str | None = None,
    property_format: str | None = None,
    search: str | None = None,
) -> list[ResidentialComplex]:
    """Применяет пользовательские фильтры к уже загруженному каталогу."""
    filtered = items
    if city:
        filtered = [item for item in filtered if item.city == city]
    if class_name:
        filtered = [item for item in filtered if item.class_name == class_name]
    if property_format:
        filtered = [item for item in filtered if item.property_format == property_format]
    if search:
        needle = search.casefold().strip()
        filtered = [
            item for item in filtered
            if needle in item.name.casefold()
            or needle in item.developer.casefold()
            or needle in item.district.casefold()
        ]
    return filtered


def build_recommendations(
    items: list[ResidentialComplex],
    *,
    city: str,
    budget_rub: int,
    area_sqm: float,
    class_name: str | None = None,
    property_format: str | None = None,
    limit: int = 3,
) -> dict:
    """Подбирает ЖК по цене метра и площади.

    Сначала показываются варианты в бюджете. Если их меньше запрошенного
    количества, добавляются ближайшие альтернативы дороже бюджета.
    Расчёт ориентировочный: конкретный лот такой площади может отсутствовать.
    """
    candidates = filter_complexes(
        items, city=city, class_name=class_name, property_format=property_format
    )
    priced: list[tuple[ResidentialComplex, dict, int]] = []
    for item in candidates:
        data = to_complex_dict(item)
        estimated_total = round(data["price_rub_m2"] * area_sqm)
        priced.append((item, data, estimated_total))

    affordable = [entry for entry in priced if entry[2] <= budget_rub]
    affordable.sort(key=lambda entry: entry[2])
    over_budget = [entry for entry in priced if entry[2] > budget_rub]
    over_budget.sort(key=lambda entry: entry[2] - budget_rub)

    # Не показываем только один объект, если бюджет не позволяет найти три.
    # Ближайшие превышения явно помечаются в поле within_budget.
    selected = (affordable + over_budget)[:limit]
    results = []
    for _item, data, estimated_total in selected:
        difference = budget_rub - estimated_total
        results.append({
            "complex": data,
            "estimated_total_rub": estimated_total,
            "budget_difference_rub": difference,
            "within_budget": estimated_total <= budget_rub,
            "budget_usage_percent": round(estimated_total / budget_rub * 100, 1),
        })

    affordable_count = len(affordable)
    if not candidates:
        message = "По заданным фильтрам ничего не найдено. Попробуйте изменить параметры."
    elif affordable_count >= limit:
        message = f"Найдено {affordable_count} вариантов в пределах бюджета."
    elif affordable_count:
        message = (
            f"В бюджете найдено {affordable_count} вариантов. Остальные позиции — "
            "ближайшие альтернативы с превышением бюджета."
        )
    else:
        message = "В этой выборке нет вариантов в бюджете. Показаны ближайшие альтернативы."

    return {
        "city": city,
        "budget_rub": budget_rub,
        "area_sqm": area_sqm,
        "results": results,
        "affordable_count": affordable_count,
        "message": message,
    }


def city_analytics(items: list[ResidentialComplex]) -> list[dict]:
    """Считает медиану и диапазон цен для каждой целевой выборки города."""
    by_city: dict[str, list[int]] = {}
    for item in items:
        price = latest_price(item)
        if price:
            by_city.setdefault(item.city, []).append(price.price_rub_m2)

    result = []
    for city, prices in sorted(by_city.items()):
        result.append({
            "city": city,
            "count": len(prices),
            "median_price_rub_m2": int(median(prices)),
            "min_price_rub_m2": min(prices),
            "max_price_rub_m2": max(prices),
        })
    return result
