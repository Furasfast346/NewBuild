# Этап 1: собираем React-интерфейс в отдельном Node-контейнере.
FROM node:22-alpine AS frontend-build
WORKDIR /build/frontend

COPY frontend/package.json ./
RUN npm install --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# Этап 2: запускаем FastAPI и раздаём собранный React из того же приложения.
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app/backend \
    DB_PATH=/app/runtime/newbuild_intel.sqlite3 \
    CATALOG_PATH=/app/data/complexes.csv

WORKDIR /app

# Отдельный непривилегированный пользователь — хорошая базовая мера безопасности.
RUN useradd --create-home --uid 10001 appuser \
    && mkdir -p /app/data /app/runtime /app/frontend/dist \
    && chown -R appuser:appuser /app

COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r /app/backend/requirements.txt

COPY --chown=appuser:appuser backend/ /app/backend/
COPY --chown=appuser:appuser data/complexes.csv /app/data/complexes.csv
COPY --from=frontend-build --chown=appuser:appuser /build/frontend/dist/ /app/frontend/dist/

USER appuser
EXPOSE 8000

# Docker и хостинг могут проверять состояние приложения этим endpoint.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD python -c "from urllib.request import urlopen; urlopen('http://127.0.0.1:8000/api/health', timeout=3)" || exit 1

# Render передаёт порт через PORT, локально используется 8000.
CMD ["sh", "-c", "uvicorn app.main:app --app-dir /app/backend --host 0.0.0.0 --port ${PORT:-8000}"]
