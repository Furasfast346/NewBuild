"""Проверки качества каталога до его записи в SQLite."""

from app.seed import _validate_row


def _valid_row():
    return {
        "city": "Москва",
        "project_name": "Тестовый ЖК",
        "developer": "Застройщик",
        "district": "Центральный",
        "class": "бизнес",
        "price_rub_m2": "800000",
        "price_basis": "Лот: 40 000 000 ₽ / 50 м²",
        "handover": "2027",
        "property_format": "квартиры",
        "checked_on": "2026-11-12",
        "source_snapshot": "Проверено 12.11.2026",
        "source_price_url": "https://example.com/price",
        "source_details_url": "https://example.com/project",
        "source_class_url": "https://example.com/class",
        "reference_total_rub": "40000000",
        "reference_area_sqm": "50",
    }


def test_catalog_row_with_consistent_lot_is_valid():
    _validate_row(_valid_row(), 2)


def test_catalog_row_with_mismatched_lot_is_rejected():
    row = _valid_row()
    row["price_rub_m2"] = "700000"
    try:
        _validate_row(row, 2)
    except ValueError as error:
        assert "расходится с расчётом" in str(error)
    else:
        raise AssertionError("Ожидалась ошибка для несогласованной цены")


def test_catalog_row_without_source_is_rejected():
    row = _valid_row()
    row["source_price_url"] = ""
    try:
        _validate_row(row, 2)
    except ValueError as error:
        assert "source_price_url" in str(error)
    else:
        raise AssertionError("Ожидалась ошибка для пустой ссылки")
