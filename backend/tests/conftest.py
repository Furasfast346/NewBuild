"""Общая тестовая конфигурация.

Тесты используют отдельный временный SQLite-файл, поэтому не изменяют
рабочую базу проекта и всегда начинают с чистого каталога из CSV.
"""

import os
import sys
import tempfile
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = PROJECT_ROOT / "backend"

# Конфигурацию задаём до импорта app.main: SQLAlchemy читает DB_PATH при старте.
TEST_DATABASE_DIR = Path(tempfile.mkdtemp(prefix="newbuild-intel-tests-"))
os.environ["DB_PATH"] = str(TEST_DATABASE_DIR / "test.sqlite3")
os.environ["CATALOG_PATH"] = str(PROJECT_ROOT / "data" / "complexes.csv")

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="session")
def client():
    """Один TestClient на весь запуск — стартует FastAPI и выполняет seed."""
    with TestClient(app) as test_client:
        yield test_client
