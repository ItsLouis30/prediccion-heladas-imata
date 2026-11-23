"""Validación cronológica exclusiva del periodo anterior al test."""
from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.metrics import balanced_accuracy_score, brier_score_loss, confusion_matrix, f1_score, recall_score

from .config import FEATURES, load_config
from .models import baseline_probabilities, candidates


def metrics(y: np.ndarray, p: np.ndarray) -> dict:
    pred = (p >= load_config()["decision_threshold"]).astype(int)
    tn, fp, fn, tp = confusion_matrix(y, pred, labels=[0, 1]).ravel()
    return {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp),
            "balanced_accuracy": float(balanced_accuracy_score(y, pred)),
            "recall_helada": float(recall_score(y, pred, pos_label=1, zero_division=0)),
            "especificidad_no_helada": float(tn / (tn + fp)) if tn + fp else None,
            "f1_no_helada": float(f1_score(y, pred, pos_label=0, zero_division=0)),
            "f1_helada": float(f1_score(y, pred, pos_label=1, zero_division=0)),
            "brier": float(brier_score_loss(y, p))}


def validate(examples: pd.DataFrame) -> pd.DataFrame:
    c = load_config()
    if not (examples.index + pd.Timedelta(days=1) < pd.Timestamp(c["test_start"])).all():
        raise ValueError("La validación no puede recibir objetivos del test")
    if examples[FEATURES].columns.tolist() != FEATURES:
        raise ValueError("Orden de características alterado")
    rows = []
    for year in c["validation_years"]:
        train = examples.loc[examples.index.year < year]
        valid = examples.loc[examples.index.year == year]
        if train.y.nunique() != 2 or valid.y.nunique() != 2:
            raise ValueError(f"Fold {year} sin ambas clases")
        probabilities = baseline_probabilities(train, valid)
        for name, model in candidates().items():
            model.fit(train[FEATURES], train.y)
            probabilities[name] = model.predict_proba(valid[FEATURES])[:, 1]
        for name, p in probabilities.items():
            rows.append({"fold_anio": year, "modelo": name,
                         "n_train": len(train), "n_valid": len(valid),
                         "positivos_valid": int(valid.y.sum()),
                         "negativos_valid": int((valid.y == 0).sum()),
                         **metrics(valid.y.to_numpy(), p)})
    return pd.DataFrame(rows)
