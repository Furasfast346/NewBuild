# NewBuild Intel

Каталог 15 жилых комплексов Москвы, Сочи и Санкт-Петербурга. Данные приложения за 13 ноября 2026 года. Для каждого сохранены цена за квадратный метр, дата проверки и ссылка на источник. В приложении можно сравнить проекты и подобрать варианты по бюджету и площади.

![Цены в исследованной выборке](assets/price_by_project.png)

## Запуск

```bash
docker compose up --build
```

[Приложение](http://localhost:8000) и [Swagger](http://localhost:8000/api/docs) работают на одном порту. При первом запуске FastAPI импортирует [каталог](data/complexes.csv) в SQLite. Docker Compose хранит базу в томе.

## Подбор по бюджету

Например, квартира площадью 50 м² в Москве с бюджетом 60 млн ₽:

```bash
curl -G http://localhost:8000/api/recommendations \
  --data-urlencode 'city=Москва' -d budget_rub=60000000 -d area_sqm=50 -d limit=3
```

Сервис умножает последнюю цену за метр на запрошенную площадь. Если вариантов в бюджете мало, добавляет ближайшие по цене и помечает их `within_budget: false`. Для решения о покупке нужны цены и наличие конкретных лотов на текущую дату.

## Разработка

Backend написан на FastAPI и SQLAlchemy, интерфейс — на React и TypeScript. Для локальной разработки нужны Python 3.12 и Node.js 22.

```bash
python -m pip install -r backend/requirements-dev.txt
make backend-dev
```

Во втором терминале выполни `make frontend-dev` и открой [localhost:5173](http://localhost:5173). Vite перенаправляет запросы `/api` на backend. Команда `make test` проверяет API и импорт каталога. GitHub Actions отдельно собирает frontend.

## Материалы

- [Предыдущий срез и его источники, 12 ноября](docs/market_report.md)
- [Методика отбора и расчёта цен](docs/methodology.md)
- [Каталог в Excel](NewBuild_Intel_Research.xlsx)
- [Архитектура](docs/architecture.md) и [развёртывание](docs/deployment.md)
- [Концепция помощника для агентства](docs/business_track.md)
