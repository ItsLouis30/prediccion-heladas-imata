"""Interpretación descriptiva de logística, sin inferencia causal."""
from __future__ import annotations

import numpy as np
import pandas as pd

from .config import FEATURES

DESCRIPTIONS = {
    "tmin_t": "Temperatura mínima observada en t", "tmax_t": "Temperatura máxima observada en t",
    "tmean_t": "Temperatura media observada en t", "rh_t": "Humedad media en t",
    "rain_t": "Precipitación acumulada en t", "tmin_lag1": "Mínima de t−1",
    "tmin_lag2": "Mínima de t−2", "tmin_lag7": "Mínima de t−7",
    "tmin_mean3": "Media reciente de mínimas", "rh_lag1": "Humedad media de t−1",
    "day_sin": "Componente seno del día del año", "day_cos": "Componente coseno del día del año",
}


def _parts(pipeline):
    if list(pipeline.named_steps) != ["imputer", "scale", "model"]:
        raise ValueError("Pipeline incompatible")
    imputer, scaler, classifier = (pipeline.named_steps[k] for k in ("imputer", "scale", "model"))
    if classifier.__class__.__name__ != "LogisticRegression" or classifier.coef_.shape != (1, len(FEATURES)):
        raise ValueError("Solo se admite la logística binaria congelada")
    for step in (imputer, scaler, classifier):
        names = getattr(step, "feature_names_in_", None)
        if names is not None and list(names) != FEATURES:
            raise ValueError("Orden de características incompatible")
    return imputer, scaler, classifier


def global_explanation(pipeline, units: dict[str, str]) -> dict:
    imputer, scaler, classifier = _parts(pipeline)
    rows = []
    for i, name in enumerate(FEATURES):
        coefficient = float(classifier.coef_[0, i])
        rows.append({"name": name, "description": DESCRIPTIONS[name], "unit": units[name],
                     "coefficient_standardized": coefficient, "absolute_coefficient": abs(coefficient),
                     "odds_ratio_per_training_sd": float(np.exp(coefficient)),
                     "direction": "favorece_helada" if coefficient > 0 else "desfavorece_helada" if coefficient < 0 else "neutra",
                     "imputer_median": float(imputer.statistics_[i]),
                     "scaler_mean": float(scaler.mean_[i]), "scaler_scale": float(scaler.scale_[i])})
    return {"intercept_log_odds": float(classifier.intercept_[0]),
            "features": sorted(rows, key=lambda row: row["absolute_coefficient"], reverse=True),
            "transformation": "SimpleImputer(median) seguido de StandardScaler; coeficientes en log-odds",
            "limitations": ["Asociaciones del modelo, no efectos causales",
                            "El intercepto no es necesariamente la probabilidad media observada",
                            "La magnitud de coeficientes no es un porcentaje universal de importancia"]}


def local_explanation(pipeline, features: pd.DataFrame) -> dict:
    if len(features) != 1 or features.columns.tolist() != FEATURES:
        raise ValueError("Se exige una fila con las 12 características en orden")
    imputer, scaler, classifier = _parts(pipeline)
    raw = features.iloc[0]
    imputed = imputer.transform(features)[0]
    standardized = scaler.transform(imputed.reshape(1, -1))[0]
    coefficients = classifier.coef_[0]
    contributions = coefficients * standardized
    intercept = float(classifier.intercept_[0])
    logit = float(intercept + np.sum(contributions))
    reconstructed = float(np.exp(-np.logaddexp(0, -logit)))
    reported = float(pipeline.predict_proba(features)[0, 1])
    difference = abs(reconstructed - reported)
    if not np.isclose(reconstructed, reported, rtol=0, atol=1e-12):
        raise ValueError("La descomposición no reproduce predict_proba")
    rows = [{"name": name, "input_value": None if pd.isna(raw[name]) else float(raw[name]),
             "used_value": float(imputed[i]), "imputed": bool(pd.isna(raw[name])),
             "transformed_value": float(standardized[i]), "coefficient": float(coefficients[i]),
             "contribution_log_odds": float(contributions[i]),
             "direction": "favorece_helada" if contributions[i] > 0 else "desfavorece_helada" if contributions[i] < 0 else "neutra"}
            for i, name in enumerate(FEATURES)]
    return {"intercept_log_odds": intercept, "total_log_odds": logit,
            "reconstructed_probability": reconstructed, "pipeline_probability": reported,
            "numerical_difference": difference, "features": rows,
            "top_favoring": [r["name"] for r in sorted(rows, key=lambda r: r["contribution_log_odds"], reverse=True)
                              if r["contribution_log_odds"] > 0][:3],
            "top_opposing": [r["name"] for r in sorted(rows, key=lambda r: r["contribution_log_odds"])
                             if r["contribution_log_odds"] < 0][:3],
            "imputed_features": [r["name"] for r in rows if r["imputed"]]}


def standardized_coefficients(fitted_pipeline) -> pd.DataFrame:
    if fitted_pipeline.named_steps["model"].__class__.__name__ != "LogisticRegression":
        raise TypeError("Solo se aceptan coeficientes de regresión logística")
    return pd.DataFrame({"caracteristica": FEATURES,
                         "coeficiente_estandarizado": fitted_pipeline.named_steps["model"].coef_[0]})
