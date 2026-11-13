"""Первичное заполнение SQLite из проверенного CSV-каталога.

Скрипт запускается при старте приложения, но только если база пустая.
Поэтому обычный перезапуск не перезаписывает данные и не плодит дубликаты.
"""

import csv
from datetime import date
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import CATALOG_PATH
from app.database import Base, SessionLocal, engine
from app.models import PriceObservation, ResidentialComplex


def _optional_int(value: str) -> int | None:
    """Преобразует пустую ячейку CSV в None, а число — в int."""
    return int(float(value)) if value and value.strip() else None


def _optional_float(value: str) -> float | None:
    return float(value.replace(",", ".")) if value and value.strip() else None


def _validate_row(row: dict[str, str], line_number: int) -> None:
    """Проверяет обязательные поля до записи строки в базу.

    Если источник содержит цену конкретного лота, пересчитываем цену метра.
    Допуск в 1% оставлен для округления в исходной карточке.
    """
    required = [
        "city", "project_name", "developer", "district", "class",
        "price_rub_m2", "price_basis", "handover", "property_format",
        "source_price_url", "source_details_url", "source_class_url", "source_snapshot", "checked_on",
    ]
    missing = [field for field in required if not row.get(field, "").strip()]
    if missing:
        raise ValueError(f"Строка {line_number}: пустые обязательные поля: {', '.join(missing)}")

    price = _optional_int(row["price_rub_m2"])
    if price is None or price <= 0:
        raise ValueError(f"Строка {line_number}: цена за м² должна быть положительным числом")

    if row["class"].strip().lower() not in {"бизнес", "премиум"}:
        raise ValueError(f"Строка {line_number}: класс должен быть «бизнес» или «премиум»")

    allowed_formats = {"квартиры", "апартаменты", "квартиры и апартаменты"}
    if row["property_format"].strip().lower() not in allowed_formats:
        raise ValueError(f"Строка {line_number}: неизвестный формат недвижимости")

    try:
        date.fromisoformat(row["checked_on"].strip())
    except ValueError as error:
        raise ValueError(f"Строка {line_number}: checked_on должен быть датой в формате ГГГГ-ММ-ДД") from error

    for field in ("source_price_url", "source_details_url", "source_class_url"):
        if not row[field].strip().startswith(("https://", "http://")):
            raise ValueError(f"Строка {line_number}: поле {field} должно содержать HTTP(S)-ссылку")

    total = _optional_int(row.get("reference_total_rub", ""))
    area = _optional_float(row.get("reference_area_sqm", ""))
    if total is not None or area is not None:
        if total is None or area is None or total <= 0 or area <= 0:
            raise ValueError(f"Строка {line_number}: цена лота и площадь должны быть указаны вместе")
        calculated = round(total / area)
        difference_percent = abs(calculated - price) / calculated * 100
        if difference_percent > 1:
            raise ValueError(
                f"Строка {line_number}: цена за м² ({price}) расходится с расчётом "
                f"по лоту ({calculated}) на {difference_percent:.2f}%"
            )


def seed_database(db: Session, csv_path: Path = CATALOG_PATH) -> int:
    """Добавляет 15 ЖК из CSV, если в базе ещё нет ни одного объекта.

    Возвращает количество добавленных комплексов. Если данные уже есть,
    ничего не меняет — это защищает локальную базу от случайного сброса.
    """
    existing_id = db.scalar(select(ResidentialComplex.id).limit(1))
    if existing_id is not None:
        return 0

    if not csv_path.exists():
        raise FileNotFoundError(f"Не найден файл каталога: {csv_path}")

    added = 0
    with csv_path.open("r", encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        required_columns = {
            "city", "project_name", "developer", "district", "class", "price_rub_m2",
            "price_basis", "handover", "property_format", "source_price_url",
            "source_details_url", "source_class_url", "source_snapshot", "checked_on", "notes",
        }
        missing = required_columns - set(reader.fieldnames or [])
        if missing:
            raise ValueError(f"В CSV отсутствуют обязательные столбцы: {', '.join(sorted(missing))}")

        seen_projects: set[tuple[str, str]] = set()
        for line_number, row in enumerate(reader, start=2):
            _validate_row(row, line_number)
            project_key = (row["city"].strip(), row["project_name"].strip().casefold())
            if project_key in seen_projects:
                raise ValueError(f"Строка {line_number}: ЖК повторяется в каталоге: {project_key[1]}")
            seen_projects.add(project_key)

            complex_item = ResidentialComplex(
                city=row["city"].strip(),
                name=row["project_name"].strip(),
                developer=row["developer"].strip(),
                district=row["district"].strip(),
                class_name=row["class"].strip().lower(),
                handover=row["handover"].strip(),
                property_format=row["property_format"].strip().lower(),
                details_url=row["source_details_url"].strip(),
                class_source_url=row["source_class_url"].strip(),
                notes=row.get("notes", "").strip(),
            )
            observation = PriceObservation(
                price_rub_m2=_optional_int(row["price_rub_m2"]),
                price_basis=row["price_basis"].strip(),
                reference_total_rub=_optional_int(row.get("reference_total_rub", "")),
                reference_area_sqm=_optional_float(row.get("reference_area_sqm", "")),
                source_url=row["source_price_url"].strip(),
                source_snapshot=row["source_snapshot"].strip(),
                checked_on=date.fromisoformat(row["checked_on"].strip()),
                is_current=True,
            )
            complex_item.price_observations.append(observation)
            db.add(complex_item)
            added += 1

    # Все 15 записей фиксируются одной транзакцией: частичный импорт невозможен.
    db.commit()
    return added


def initialize_database() -> int:
    """Создаёт таблицы и выполняет безопасный seed при первом запуске."""
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        return seed_database(db)


if __name__ == "__main__":
    count = initialize_database()
    print(f"SQLite готова. Добавлено объектов: {count}.")
