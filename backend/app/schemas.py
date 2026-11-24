"""Contratos públicos estables de la API."""
from __future__ import annotations

import math
from datetime import date

from pydantic import BaseModel, ConfigDict, field_validator


class FeaturesIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tmin_t: float
    tmax_t: float
    tmean_t: float
    rh_t: float
    rain_t: float
    tmin_lag1: float
    tmin_lag2: float
    tmin_lag7: float
    tmin_mean3: float
    rh_lag1: float
    day_sin: float
    day_cos: float

    @field_validator("*", mode="before")
    @classmethod
    def numeric_finite(cls, value):
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
            raise ValueError("Se requiere un número finito; unidades: °C, %, mm/día o adimensional")
        return value

    @field_validator("rh_t", "rh_lag1")
    @classmethod
    def humidity(cls, value):
        if not 0 <= value <= 100:
            raise ValueError("Humedad fuera de 0–100 %")
        return value

    @field_validator("rain_t")
    @classmethod
    def precipitation(cls, value):
        if value < 0:
            raise ValueError("Precipitación negativa")
        return value

    @field_validator("day_sin", "day_cos")
    @classmethod
    def trigonometric(cls, value):
        if not -1 <= value <= 1:
            raise ValueError("Valor trigonométrico fuera de [-1,1]")
        return value


class HistoricalIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    station: str
    emission_date: date


class PredictionOut(BaseModel):
    station: str
    emission_date: date | None
    target_date: date | None
    frost_class: int
    frost_probability: float
    threshold: float
    model: str
    model_version: str
    source: str
    scope: str
    limitations: list[str]


class HealthOut(BaseModel):
    status: str
    model_loaded: bool
    model_version: str | None
    historical_data_available: bool


class StationOut(BaseModel):
    id: str
    name: str
    region: str
    country: str
    latitude: float
    longitude: float
    altitude_m: int
    historical_start: date
    historical_end: date
    historical_data_available: bool
    limitations: list[str]


class HourlyObservationOut(BaseModel):
    date: date
    hour: str
    temperature_c: float | None
    humidity_pct: float | None
    precipitation_mm: float | None


class DailyObservationOut(BaseModel):
    date: date
    temperature_min_c: float | None
    temperature_max_c: float | None
    temperature_mean_c: float | None
    humidity_mean_pct: float | None
    precipitation_mm: float | None
    valid_temperature_hours: int
    rows: int


class ObservationsOut(BaseModel):
    station: str
    resolution: str
    source: str
    total: int
    offset: int
    limit: int
    items: list[HourlyObservationOut | DailyObservationOut]


class MetricRowOut(BaseModel):
    modelo: str
    n_train: int
    n_test: int
    positivos_test: int
    negativos_test: int
    tn: int
    fp: int
    fn: int
    tp: int
    balanced_accuracy: float
    recall_helada: float
    especificidad_no_helada: float
    f1_no_helada: float
    f1_helada: float
    brier: float


class MetricsOut(BaseModel):
    selected_before_test: str
    train_period: list[date]
    test_target_period: list[date]
    results: list[MetricRowOut]


class ComparisonOut(BaseModel):
    selection_rule: str
    selected_model: str
    results: list[MetricRowOut]


class FeatureContributionOut(BaseModel):
    name: str
    input_value: float
    transformed_value: float
    coefficient: float
    contribution_log_odds: float


class ExplanationOut(PredictionOut):
    intercept_log_odds: float
    total_log_odds: float
    features: list[FeatureContributionOut]
    interpretation: str
