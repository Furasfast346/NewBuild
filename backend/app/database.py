"""Подключение к SQLite и управление SQLAlchemy-сессиями."""

from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import DATABASE_PATH


class Base(DeclarativeBase):
    """Общий базовый класс для таблиц базы данных."""


# Создаём папку, если пользователь указал новый путь через DB_PATH.
DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)

engine = create_engine(
    f"sqlite:///{DATABASE_PATH.as_posix()}",
    # FastAPI обрабатывает разные запросы в разных потоках.
    connect_args={"check_same_thread": False, "timeout": 30},
    echo=False,
)


@event.listens_for(engine, "connect")
def configure_sqlite_connection(dbapi_connection, _connection_record) -> None:
    """Включает необходимые настройки на каждом новом соединении SQLite."""
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA busy_timeout=30000")
    cursor.close()


SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency: создаёт сессию и всегда закрывает её после запроса."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
