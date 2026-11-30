/**
 * Contratos HTTP de la API FastAPI de Imata (`/api/v1`).
 * Transcritos de `backend/app/schemas.py` y contrastados con `/openapi.json`.
 * Las fechas llegan como cadenas ISO `YYYY-MM-DD`.
 */

export type IsoDate = string;

/** Orden oficial de las 12 características (`src/heladas_imata/config.py`). */
export const FEATURE_NAMES = [
  "tmin_t",
  "tmax_t",
  "tmean_t",
  "rh_t",
  "rain_t",
  "tmin_lag1",
  "tmin_lag2",
  "tmin_lag7",
  "tmin_mean3",
  "rh_lag1",
  "day_sin",
  "day_cos",
] as const;

export type FeatureName = (typeof FEATURE_NAMES)[number];

/** Cuerpo `FeaturesIn`: las 12 claves son obligatorias; `null` = dato ausente. */
export type FeaturesIn = Record<FeatureName, number | null>;

export interface HistoricalIn {
  station: string;
  emission_date: IsoDate;
}

export interface ScenarioIn {
  original: FeaturesIn;
  modified: FeaturesIn;
}

export interface HealthOut {
  status: "ok" | "degraded" | string;
  model_loaded: boolean;
  model_version: string | null;
  historical_data_available: boolean;
}

export interface StationOut {
  id: string;
  name: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
  altitude_m: number;
  historical_start: IsoDate;
  historical_end: IsoDate;
  historical_data_available: boolean;
  limitations: string[];
}

export interface HourlyObservationOut {
  date: IsoDate;
  hour: string;
  temperature_c: number | null;
  humidity_pct: number | null;
  precipitation_mm: number | null;
}

export interface DailyObservationOut {
  date: IsoDate;
  temperature_min_c: number | null;
  temperature_max_c: number | null;
  temperature_mean_c: number | null;
  humidity_mean_pct: number | null;
  precipitation_mm: number | null;
  valid_temperature_hours: number;
  rows: number;
}

export type Resolution = "daily" | "hourly";

export interface ObservationsOut {
  station: string;
  resolution: Resolution | string;
  source: string;
  total: number;
  offset: number;
  limit: number;
  items: Array<HourlyObservationOut | DailyObservationOut>;
}

export interface ObservationsQuery {
  station: string;
  start_date: IsoDate;
  end_date: IsoDate;
  resolution: Resolution;
  offset: number;
  limit: number;
}

export interface PredictionOut {
  station: string;
  emission_date: IsoDate | null;
  target_date: IsoDate | null;
  frost_class: number;
  frost_probability: number;
  threshold: number;
  model: string;
  model_version: string;
  source: string;
  scope: string;
  limitations: string[];
}

export interface MetricRowOut {
  modelo: string;
  n_train: number;
  n_test: number;
  positivos_test: number;
  negativos_test: number;
  tn: number;
  fp: number;
  fn: number;
  tp: number;
  balanced_accuracy: number;
  recall_helada: number;
  especificidad_no_helada: number;
  f1_no_helada: number;
  f1_helada: number;
  brier: number;
}

export interface MetricsOut {
  selected_before_test: string;
  train_period: IsoDate[];
  test_target_period: IsoDate[];
  results: MetricRowOut[];
}

export interface ComparisonOut {
  selection_rule: string;
  selected_model: string;
  results: MetricRowOut[];
}

export type ContributionDirection = "favorece_helada" | "desfavorece_helada" | "neutra";

export interface FeatureContributionOut {
  name: FeatureName;
  input_value: number | null;
  used_value: number;
  imputed: boolean;
  transformed_value: number;
  coefficient: number;
  contribution_log_odds: number;
  direction: ContributionDirection | string;
}

export interface ExplanationOut extends PredictionOut {
  intercept_log_odds: number;
  total_log_odds: number;
  reconstructed_probability: number;
  pipeline_probability: number;
  numerical_difference: number;
  features: FeatureContributionOut[];
  top_favoring: FeatureName[];
  top_opposing: FeatureName[];
  imputed_features: FeatureName[];
  interpretation: string;
}

export interface GlobalFeatureOut {
  name: FeatureName;
  description: string;
  unit: string;
  coefficient_standardized: number;
  absolute_coefficient: number;
  odds_ratio_per_training_sd: number;
  direction: ContributionDirection | string;
  imputer_median: number;
  scaler_mean: number;
  scaler_scale: number;
}

export interface GlobalExplanationOut {
  model_version: string;
  intercept_log_odds: number;
  features: GlobalFeatureOut[];
  transformation: string;
  limitations: string[];
}

export interface ScenarioOut {
  original: ExplanationOut;
  modified: ExplanationOut;
  probability_difference_percentage_points: number;
  contribution_changes_log_odds: Record<FeatureName, number>;
  class_changed: boolean;
  warnings: string[];
}

export interface RidgeFeatureContributionOut {
  name: string; input_value: number | null; used_value: number; imputed: boolean;
  transformed_value: number; coefficient_standardized: number; contribution_c: number;
}
export interface RidgeExplanationOut {
  prediction_c: number; lower_c: number; upper_c: number; reconstructed_c: number;
  numerical_difference_c: number; intercept_c: number; features: RidgeFeatureContributionOut[];
  top_warming: string[]; top_cooling: string[]; imputed_features: string[];
}
export interface RidgeGlobalOut { model_version: string; features: Array<{ name: string; coefficient_standardized: number; unit: string }>; interpretation: string }
export interface MultimodelOut {
  station: string; emission_date: IsoDate | null; target_date: IsoDate | null;
  logistic: ExplanationOut; ridge: RidgeExplanationOut; agreement: string;
  observed_target_min_c: number | null; source: string; scope: string;
  model_versions: Record<string, string>; limitations: string[];
}

export type RidgeFeaturesIn = FeaturesIn & {
  tmin_delta1: number | null; tmin_delta2: number | null; tmin_std3: number | null;
  temp_range_t: number | null; rh_std3: number | null; rain_sum3: number | null;
  rain_sum7: number | null; hourly_temp_std_t: number | null; hourly_rh_std_t: number | null;
};

export type AssistantContext =
  | { mode: "historical"; emission_date: IsoDate }
  | { mode: "features"; features: RidgeFeaturesIn }
  | { mode: "comparison"; features: RidgeFeaturesIn; scenario_b: RidgeFeaturesIn };

export interface AssistantIn {
  question: string; history: Array<{ role: "user" | "assistant"; text: string }>;
}

export interface AssistantOut {
  answer: string; potential_consequences?: string | null; recommendations: string[];
  sources?: Array<{ institution: string; title: string; url: string; scope: string }>;
  evidence_fields: string[];
  provider_status: "gemini" | "fallback"; context_mode: string; model_version: string | null;
}
export interface MultimodelOOFRow {
  emission_date: IsoDate; target_date: IsoDate; fold_anio: number; observed_min_c: number;
  ridge_pred_c: number; ridge_lower_c: number; ridge_upper_c: number; p_logistica: number;
  classification_frost: number; regression_frost: number; agreement: string;
}
export interface MultimodelOOFOut {
  source: string; scope: string; total: number; offset: number; limit: number; items: MultimodelOOFRow[];
}

/** Error de validación de FastAPI (422). */
export interface ValidationIssue {
  loc: Array<string | number>;
  msg: string;
  type: string;
}
