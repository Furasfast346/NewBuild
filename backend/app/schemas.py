"""Pydantic-схемы: описывают, в каком формате API отдаёт данные."""

from datetime import date
from pydantic import BaseModel, ConfigDict, Field


class PriceObservationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    price_rub_m2: int
    reference_total_rub: int | None
    reference_area_sqm: float | None
    price_basis: str
    source_url: str
    source_snapshot: str
    checked_on: date
    is_current: bool


class ComplexOut(BaseModel):
    id: int
    city: str
    name: str
    developer: str
    district: str
    class_name: str
    handover: str
    property_format: str
    details_url: str
    class_source_url: str
    notes: str
    price_rub_m2: int
    reference_total_rub: int | None = None
    reference_area_sqm: float | None = None
    price_basis: str
    price_source_url: str
    source_snapshot: str
    checked_on: date


class CityStatsOut(BaseModel):
    city: str
    count: int
    median_price_rub_m2: int
    min_price_rub_m2: int
    max_price_rub_m2: int


class StatsOut(BaseModel):
    total_complexes: int
    total_cities: int
    last_checked_on: date | None
    cities: list[CityStatsOut]


class RecommendationQuery(BaseModel):
    city: str
    budget_rub: int = Field(gt=0)
    area_sqm: float = Field(gt=0, le=1000)
    class_name: str | None = None
    property_format: str | None = None
    limit: int = Field(default=3, ge=1, le=10)


class RecommendationOut(BaseModel):
    complex: ComplexOut
    estimated_total_rub: int
    budget_difference_rub: int
    within_budget: bool
    budget_usage_percent: float


class RecommendationResult(BaseModel):
    city: str
    budget_rub: int
    area_sqm: float
    results: list[RecommendationOut]
    affordable_count: int
    message: str
