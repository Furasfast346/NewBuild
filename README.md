# NewBuild Intel

[![CI](https://github.com/Furasfast346/NewBuild/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Furasfast346/NewBuild/actions/workflows/ci.yml)

A full-stack property research dashboard. Explore residential developments, compare price observations and estimate which properties fit a given budget and floor area.

**Python · FastAPI · SQLAlchemy · React · TypeScript · Docker**

## Try it

```bash
docker compose up --build
```

Open [the dashboard](http://localhost:8000) or [Swagger](http://localhost:8000/api/docs). An empty database is populated with the bundled research catalog automatically.

Start with the market overview, filter the catalog, then use the recommendation or comparison page to explore properties within your budget.

## Features

| Area | Functionality |
| --- | --- |
| Market overview | Median prices and charts across three cities |
| Catalog | Search, filters, source links and price history |
| Recommendations | Estimated property cost and budget fit |
| Comparison | Compare 2–5 developments at the same floor area |
| Export | Download source-linked catalog as CSV |

The dataset contains 15 developments and represents a research snapshot dated November 12, 2026, not current listing availability or an offer.

## Architecture

```mermaid
flowchart LR
    U[Browser] --> R[React and TypeScript]
    R --> F[FastAPI]
    F --> B[Catalog and recommendation logic]
    B --> S[(SQLite)]
    C[Research CSV] --> I[Validated seed import]
    I --> S
```

Property records and price observations are separate tables, so new observations need not duplicate the development record. The final Docker image serves the compiled React application and API from one origin.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/complexes | Filter the catalog |
| GET | /api/complexes/{id} | Property details |
| GET | /api/complexes/{id}/prices | Price observations |
| GET | /api/stats | Summary statistics |
| GET | /api/analytics/prices | Chart data |
| GET | /api/recommendations | Budget-based shortlist |
| POST | /api/compare | Compare selected properties |
| GET | /api/export/complexes.csv | Export catalog |
| GET | /api/health | Backend and database check |

## Verification

```bash
pip install -r backend/requirements-dev.txt
PYTHONPATH=backend python -m pytest backend/tests
cd frontend
npm install
npm run build
```

CI tests backend behavior, compiles the frontend, builds the complete Docker image and checks the served React assets and comparison API over HTTP.

## Further reading

- [Research and development guide (RU)](docs/project-guide-ru.md)
- [Data methodology](docs/methodology.md)
- [Market research](docs/market_report.md)
- [Property comparison](docs/comparison.md)
- [Deployment configuration](render.yaml)

## Trade-offs

The catalog is a small research dataset, so SQLite and a single application are sufficient. Recommendations use deterministic calculations, not an LLM. The proposed AI assistant in the research documents is a concept, not a deployed feature. Estimates must not be treated as live quotes.
