"""Настройки приложения.

Все пути и параметры окружения собраны здесь, чтобы приложение одинаково
запускалось локально, в Docker и на облачном хостинге.
"""

import os
from pathlib import Path

# Корень репозитория: backend/app/config.py -> два уровня вверх.
PROJECT_ROOT = Path(__file__).resolve().parents[2]

# Локально база лежит рядом с CSV. На Render путь переопределяется в render.yaml.
DEFAULT_DATABASE_PATH = PROJECT_ROOT / "data" / "newbuild_intel.sqlite3"
DEFAULT_CATALOG_PATH = PROJECT_ROOT / "data" / "complexes.csv"

DATABASE_PATH = Path(os.getenv("DB_PATH", str(DEFAULT_DATABASE_PATH))).expanduser()
CATALOG_PATH = Path(os.getenv("CATALOG_PATH", str(DEFAULT_CATALOG_PATH))).expanduser()

APP_NAME = "NewBuild Intel API"
APP_VERSION = "1.1.0"
