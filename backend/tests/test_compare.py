def test_comparison_preserves_order_and_calculates_prices(client):
    catalog = client.get("/api/complexes").json()
    selected = [catalog[3], catalog[0], catalog[2]]
    ids = [row["id"] for row in selected]
    budget = 30_000_000
    response = client.post("/api/compare", json={
        "ids": ids, "budget_rub": budget, "area_sqm": 50,
    })
    assert response.status_code == 200
    data = response.json()
    assert [row["complex"]["id"] for row in data["results"]] == ids
    for row in data["results"]:
        total = row["complex"]["price_rub_m2"] * 50
        assert row["estimated_total_rub"] == total
        assert row["budget_difference_rub"] == budget - total
    assert data["cheapest_id"] == min(selected, key=lambda row: row["price_rub_m2"])["id"]


def test_comparison_rejects_bad_selection(client):
    for ids in ([1], [1, 1], [0, 1], list(range(1, 7))):
        assert client.post("/api/compare", json={
            "ids": ids, "budget_rub": 100, "area_sqm": 50,
        }).status_code == 422


def test_comparison_missing_id(client):
    first = client.get("/api/complexes").json()[0]["id"]
    assert client.post("/api/compare", json={
        "ids": [first, 999999], "budget_rub": 100, "area_sqm": 50,
    }).status_code == 404
