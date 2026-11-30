"""Contratos públicos estables de la API."""
from __future__ import annotations

import math
from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class FeaturesIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tmin_t: float | None
    tmax_t: float | None
    tmean_t: float | None
    rh_t: float | None
    rain_t: float | None
    tmin_lag1: float | None
    tmin_lag2: float | None
    tmin_lag7: float | None
    tmin_mean3: float | None
    rh_lag1: float | None
    day_sin: float | None
    day_cos: float | None

    @field_validator("*", mode="before")
    @classmethod
    def numeric_finite(cls, value):
        if value is None:
            return None
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
            raise ValueError("Se requiere un número finito; unidades: °C, %, mm/día o adimensional")
        return value

    @field_validator("rh_t", "rh_lag1")
    @classmethod
    def humidity(cls, value):
        if value is None:
            return None
        if not 0 <= value <= 100:
            raise ValueError("Humedad fuera de 0–100 %")
        return value

    @field_validator("rain_t")
    @classmethod
    def precipitation(cls, value):
        if value is None:
            return None
        if value < 0:
            raise ValueError("Precipitación negativa")
        return value

    @field_validator("day_sin", "day_cos")
    @classmethod
    def trigonometric(cls, value):
        if value is None:
            return None
        if not -1 <= value <= 1:
            raise ValueError("Valor trigonométrico fuera de [-1,1]")
        return value


class RidgeFeaturesIn(FeaturesIn):
    tmin_delta1: float | None
    tmin_delta2: float | None
    tmin_std3: float | None
    temp_range_t: float | None
    rh_std3: float | None
    rain_sum3: float | None
    rain_sum7: float | None
    hourly_temp_std_t: float | None
    hourly_rh_std_t: float | None

    @field_validator("tmin_std3", "temp_range_t", "rh_std3", "rain_sum3", "rain_sum7", "hourly_temp_std_t", "hourly_rh_std_t")
    @classmethod
    def nonnegative_derived(cls, value):
        if value is not None and value < 0:
            raise ValueError("Una amplitud, desviación o precipitación acumulada no puede ser negativa")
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
    input_value: float | None
    used_value: float
    imputed: bool
    transformed_value: float
    coefficient: float
    contribution_log_odds: float
    direction: str


class ExplanationOut(PredictionOut):
    intercept_log_odds: float
    total_log_odds: float
    reconstructed_probability: float
    pipeline_probability: float
    numerical_difference: float
    features: list[FeatureContributionOut]
    top_favoring: list[str]
    top_opposing: list[str]
    imputed_features: list[str]
    interpretation: str


class GlobalFeatureOut(BaseModel):
    name: str
    description: str
    unit: str
    coefficient_standardized: float
    absolute_coefficient: float
    odds_ratio_per_training_sd: float
    direction: str
    imputer_median: float
    scaler_mean: float
    scaler_scale: float


class GlobalExplanationOut(BaseModel):
    model_version: str
    intercept_log_odds: float
    features: list[GlobalFeatureOut]
    transformation: str
    limitations: list[str]


class ScenarioIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    original: FeaturesIn
    modified: FeaturesIn


class ScenarioOut(BaseModel):
    original: ExplanationOut
    modified: ExplanationOut
    probability_difference_percentage_points: float
    contribution_changes_log_odds: dict[str, float]
    class_changed: bool
    warnings: list[str]


class RidgeFeatureContributionOut(BaseModel):
    name: str
    input_value: float | None
    used_value: float
    imputed: bool
    transformed_value: float
    coefficient_standardized: float
    contribution_c: float


class RidgeExplanationOut(BaseModel):
    prediction_c: float
    lower_c: float
    upper_c: float
    reconstructed_c: float
    numerical_difference_c: float
    intercept_c: float
    features: list[RidgeFeatureContributionOut]
    top_warming: list[str]
    top_cooling: list[str]
    imputed_features: list[str]


class MultimodelOut(BaseModel):
    station: str
    emission_date: date | None
    target_date: date | None
    logistic: ExplanationOut
    ridge: RidgeExplanationOut
    agreement: str
    observed_target_min_c: float | None
    source: str
    scope: str
    model_versions: dict[str, str]
    limitations: list[str]


class MultimodelOOFRow(BaseModel):
    emission_date: date
    target_date: date
    fold_anio: int
    observed_min_c: float
    ridge_pred_c: float
    ridge_lower_c: float
    ridge_upper_c: float
    p_logistica: float
    classification_frost: int
    regression_frost: int
    agreement: str


class MultimodelOOFOut(BaseModel):
    source: str
    scope: str
    total: int
    offset: int
    limit: int
    items: list[MultimodelOOFRow]


class AssistantTurn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: str = Field(pattern="^(user|assistant)$")
    text: str = Field(min_length=1, max_length=500)


class AssistantIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mode: str = Field(pattern="^(historical|features|comparison)$")
    question: str = Field(min_length=1, max_length=500)
    emission_date: date | None = None
    features: RidgeFeaturesIn | None = None
    scenario_b: RidgeFeaturesIn | None = None
    history: list[AssistantTurn] = Field(default_factory=list, max_length=6)

    @model_validator(mode="after")
    def matching_context(self):
        if self.mode == "historical" and (self.emission_date is None or self.features is not None or self.scenario_b is not None):
            raise ValueError("Una consulta histórica requiere solo emission_date")
        if self.mode == "features" and (self.features is None or self.emission_date is not None or self.scenario_b is not None):
            raise ValueError("Una consulta manual requiere solo features")
        if self.mode == "comparison" and (self.features is None or self.scenario_b is None or self.emission_date is not None):
            raise ValueError("La comparación requiere features y scenario_b")
        return self


class AssistantOut(BaseModel):
    answer: str
    potential_consequences: str | None = None
    recommendations: list[str]
    sources: list[dict[str, str]] = Field(default_factory=list)
    evidence_fields: list[str]
    provider_status: Literal["gemini", "fallback"]
    context_mode: Literal["historical", "features", "comparison"]
    model_version: str | None
