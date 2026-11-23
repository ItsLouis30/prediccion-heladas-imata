"""Contrato de inferencia por 12 características, sin entrenamiento."""
from __future__ import annotations

import numpy as np
import pandas as pd

from .config import FEATURES


def predict_features(pipeline, features: pd.DataFrame, threshold: float = 0.5) -> tuple[int, float]:
    if features.columns.tolist() != FEATURES or len(features) != 1:
        raise ValueError("Se exige una fila con las 12 características en el orden congelado")
    if list(pipeline.named_steps) != ["imputer", "scale", "model"]:
        raise ValueError("El pipeline exportado no tiene imputador, escalador y clasificador")
    p = float(pipeline.predict_proba(features)[0, 1])
    if not np.isfinite(p) or not 0 <= p <= 1:
        raise ValueError("Probabilidad inválida")
    return int(p >= threshold), p
