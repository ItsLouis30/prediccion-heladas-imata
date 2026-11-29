"""Características, pipeline y explicabilidad del Ridge experimental v2."""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from .config import FEATURES
from .features import aggregate_daily, build_examples

RIDGE_FEATURES = FEATURES + [
    "tmin_delta1", "tmin_delta2", "tmin_std3", "temp_range_t", "rh_std3",
    "rain_sum3", "rain_sum7", "hourly_temp_std_t", "hourly_rh_std_t",
]
RIDGE_MODEL_VERSION = "ridge_imata_v2_exp1"


def ridge_pipeline() -> Pipeline:
    return Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scale", StandardScaler()),
        ("model", Ridge(alpha=1.0)),
    ])


def extended_features(raw: pd.DataFrame) -> pd.DataFrame:
    daily = aggregate_daily(raw, allow_reserved=True)
    data = raw.copy()
    data["date"] = pd.to_datetime(data.FECHA.astype(str), format="%Y%m%d")
    hourly = data.groupby("date").agg(
        hourly_temp_std_t=("TEMP", "std"), hourly_rh_std_t=("HR", "std"))
    result = pd.DataFrame(index=daily.index)
    result["tmin_delta1"] = daily.tmin_t - daily.tmin_lag1
    result["tmin_delta2"] = daily.tmin_t - daily.tmin_lag2
    result["tmin_std3"] = daily.tmin_t.rolling(3, min_periods=2).std()
    result["temp_range_t"] = daily.tmax_t - daily.tmin_t
    result["rh_std3"] = daily.rh_t.rolling(3, min_periods=2).std()
    result["rain_sum3"] = daily.rain_t.rolling(3, min_periods=1).sum()
    result["rain_sum7"] = daily.rain_t.rolling(7, min_periods=1).sum()
    return result.join(hourly)


def build_ridge_frame(raw: pd.DataFrame) -> pd.DataFrame:
    examples = build_examples(raw)
    daily = aggregate_daily(raw, allow_reserved=True)
    extras = extended_features(raw).reindex(examples.index)
    frame = examples.copy()
    for name in extras.columns:
        frame[name] = extras[name]
    frame["target_min_c"] = daily.tmin_t.shift(-1).loc[examples.index].to_numpy(dtype=float)
    return frame


def ridge_contributions(pipeline: Pipeline, frame: pd.DataFrame) -> dict:
    if frame.columns.tolist() != RIDGE_FEATURES:
        raise ValueError("Orden de características Ridge incompatible")
    imputer = pipeline.named_steps["imputer"]
    scaler = pipeline.named_steps["scale"]
    model = pipeline.named_steps["model"]
    values = frame.to_numpy(dtype=float)
    imputed = imputer.transform(frame)
    transformed = scaler.transform(imputed)
    coef = np.asarray(model.coef_).ravel()
    intercept = float(np.asarray(model.intercept_).ravel()[0])
    contributions = transformed * coef
    predictions = pipeline.predict(frame)
    rows = []
    for i, prediction in enumerate(predictions):
        items = []
        for j, name in enumerate(RIDGE_FEATURES):
            items.append({
                "name": name,
                "input_value": None if pd.isna(values[i, j]) else float(values[i, j]),
                "used_value": float(imputed[i, j]),
                "imputed": bool(pd.isna(values[i, j])),
                "transformed_value": float(transformed[i, j]),
                "coefficient_standardized": float(coef[j]),
                "contribution_c": float(contributions[i, j]),
            })
        reconstruction = intercept + float(contributions[i].sum())
        rows.append({"prediction_c": float(prediction), "reconstructed_c": reconstruction,
                     "numerical_difference_c": float(prediction - reconstruction),
                     "intercept_c": intercept, "features": items,
                     "top_warming": [x["name"] for x in sorted(items, key=lambda x: x["contribution_c"], reverse=True)[:3]],
                     "top_cooling": [x["name"] for x in sorted(items, key=lambda x: x["contribution_c"])[:3]],
                     "imputed_features": [x["name"] for x in items if x["imputed"]]})
    return rows


def load_interval_metadata(path: Path) -> dict:
    import json
    return json.loads(path.read_text(encoding="utf-8"))
