.PHONY: up down test backend-dev frontend-dev

# Полный запуск в Docker: backend, frontend и SQLite.
up:
	docker compose up --build

# Остановить контейнеры, сохранив volume с базой.
down:
	docker compose down

# Запустить автоматические тесты backend.
test:
	PYTHONPATH=backend pytest -q backend/tests

# Для разработки используйте два терминала: make backend-dev и make frontend-dev.
backend-dev:
	PYTHONPATH=backend uvicorn app.main:app --app-dir backend --reload --port 8000

frontend-dev:
	cd frontend && npm install && npm run dev
