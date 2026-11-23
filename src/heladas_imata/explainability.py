"""Interpretación descriptiva de logística, sin inferencia causal."""
from __future__ import annotations

import pandas as pd

from .config import FEATURES


def standardized_coefficients(fitted_pipeline) -> pd.DataFrame:
    if fitted_pipeline.named_steps["model"].__class__.__name__ != "LogisticRegression":
        raise TypeError("Solo se aceptan coeficientes de regresión logística")
    return pd.DataFrame({"caracteristica": FEATURES,
                         "coeficiente_estandarizado": fitted_pipeline.named_steps["model"].coef_[0]})
