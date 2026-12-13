"""Check the assembled frontend, catalog and comparison API."""
import json
import re
from urllib.request import Request, urlopen


BASE = "http://127.0.0.1:18000"


def get(path):
    with urlopen(BASE + path, timeout=10) as response:
        return response.read()


assert json.loads(get("/api/health"))["status"] == "ok"
page = get("/").decode()
assets = re.findall(r'(?:src|href)="(/assets/[^"]+)"', page)
assert any(asset.endswith(".js") for asset in assets), "Missing compiled JavaScript"
for asset in assets:
    assert get(asset), asset
items = json.loads(get("/api/complexes"))
assert len(items) >= 2
ids = [item["id"] for item in items[:2]]
payload = {"ids": ids, "budget_rub": 50_000_000, "area_sqm": 50}
request = Request(BASE + "/api/compare", data=json.dumps(payload).encode(),
                  headers={"Content-Type": "application/json"})
with urlopen(request, timeout=10) as response:
    result = json.load(response)
assert [row["complex"]["id"] for row in result["results"]] == ids
for row in result["results"]:
    assert row["estimated_total_rub"] == row["complex"]["price_rub_m2"] * 50
print("Full-stack container smoke test passed")
