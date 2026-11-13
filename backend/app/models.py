"""Таблицы базы данных.

Мы разделяем сам жилой комплекс и его цены: информация о ЖК меняется редко,
а ценовые наблюдения могут обновляться несколько раз. Так сохраняется история.
"""

from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Index, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class ResidentialComplex(Base):
    """Карточка жилого комплекса — название, локация, класс и срок сдачи."""

    __tablename__ = "residential_complexes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    city: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False, index=True)
    developer: Mapped[str] = mapped_column(String(180), nullable=False)
    district: Mapped[str] = mapped_column(String(240), nullable=False)
    class_name: Mapped[str] = mapped_column("class", String(30), nullable=False, index=True)
    handover: Mapped[str] = mapped_column(String(120), nullable=False)
    property_format: Mapped[str] = mapped_column(String(60), nullable=False)
    details_url: Mapped[str] = mapped_column(Text, nullable=False)
    class_source_url: Mapped[str] = mapped_column(Text, nullable=False)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)

    price_observations: Mapped[list["PriceObservation"]] = relationship(
        back_populates="complex", cascade="all, delete-orphan", order_by="PriceObservation.checked_on.desc()"
    )


class PriceObservation(Base):
    """Одно ценовое наблюдение с датой и подтверждающим источником."""

    __tablename__ = "price_observations"
    __table_args__ = (
        Index("ix_price_complex_checked", "complex_id", "checked_on"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    complex_id: Mapped[int] = mapped_column(
        ForeignKey("residential_complexes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    price_rub_m2: Mapped[int] = mapped_column(Integer, nullable=False)
    price_basis: Mapped[str] = mapped_column(Text, nullable=False)
    reference_total_rub: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reference_area_sqm: Mapped[float | None] = mapped_column(Float, nullable=True)
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    source_snapshot: Mapped[str] = mapped_column(Text, nullable=False)
    checked_on: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    is_current: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    complex: Mapped[ResidentialComplex] = relationship(back_populates="price_observations")
