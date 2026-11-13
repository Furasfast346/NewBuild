"""Интеграционные проверки основного REST API."""

import csv
import io


def test_health_checks_api_and_sqlite(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["database"] == "ok"


def test_catalog_contains_fifteen_complexes(client):
    response = client.get("/api/complexes")
    assert response.status_code == 200
    items = response.json()
    assert len(items) == 15
    assert {item["city"] for item in items} == {"Сочи", "Москва", "Санкт-Петербург"}
    assert all(item["price_rub_m2"] > 0 for item in items)
    assert all(item["price_source_url"].startswith("https://") for item in items)


def test_city_filter_returns_five_rows(client):
    response = client.get("/api/complexes", params={"city": "Сочи"})
    assert response.status_code == 200
    assert len(response.json()) == 5
    assert all(item["city"] == "Сочи" for item in response.json())


def test_search_filter_works(client):
    response = client.get("/api/complexes", params={"search": "ЗИЛАРТ"})
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "ЗИЛАРТ"


def test_complex_details_and_missing_id(client):
    items = client.get("/api/complexes").json()
    complex_id = items[0]["id"]
    assert client.get(f"/api/complexes/{complex_id}").status_code == 200
    assert client.get("/api/complexes/999999").status_code == 404


def test_price_history_is_returned_for_complex(client):
    item = client.get("/api/complexes").json()[0]
    response = client.get(f"/api/complexes/{item['id']}/prices")
    assert response.status_code == 200
    history = response.json()
    assert len(history) == 1
    assert history[0]["price_rub_m2"] == item["price_rub_m2"]
    assert history[0]["source_url"] == item["price_source_url"]


def test_city_stats_are_consistent(client):
    response = client.get("/api/stats")
    assert response.status_code == 200
    data = response.json()
    assert data["total_complexes"] == 15
    assert data["total_cities"] == 3
    assert {city["count"] for city in data["cities"]} == {5}


def test_recommendation_calculation_is_exact(client):
    response = client.get(
        "/api/recommendations",
        params={"city": "Москва", "budget_rub": 100_000_000, "area_sqm": 50},
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data["results"]) == 3
    for result in data["results"]:
        expected = round(result["complex"]["price_rub_m2"] * 50)
        assert result["estimated_total_rub"] == expected
        assert result["within_budget"] is True


def test_recommendation_marks_over_budget_alternatives(client):
    response = client.get(
        "/api/recommendations",
        params={"city": "Сочи", "budget_rub": 1_000, "area_sqm": 50},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["affordable_count"] == 0
    assert len(data["results"]) == 3
    assert all(result["within_budget"] is False for result in data["results"])


def test_recommendation_rejects_invalid_inputs(client):
    invalid_area = client.get(
        "/api/recommendations",
        params={"city": "Москва", "budget_rub": 10_000_000, "area_sqm": 0},
    )
    assert invalid_area.status_code == 422

    unknown_city = client.get(
        "/api/recommendations",
        params={"city": "Казань", "budget_rub": 10_000_000, "area_sqm": 50},
    )
    assert unknown_city.status_code == 422


def test_csv_export_contains_all_catalog_rows(client):
    response = client.get("/api/export/complexes.csv")
    assert response.status_code == 200
    rows = list(csv.DictReader(io.StringIO(response.content.decode("utf-8-sig"))))
    assert len(rows) == 15
    assert "price_source_url" in rows[0]
    assert "reference_total_rub" in rows[0]


def test_openapi_documentation_contains_main_routes(client):
    response = client.get("/api/openapi.json")
    assert response.status_code == 200
    paths = response.json()["paths"]
    assert "/api/complexes" in paths
    assert "/api/recommendations" in paths
    assert "/api/complexes/{complex_id}/prices" in paths
