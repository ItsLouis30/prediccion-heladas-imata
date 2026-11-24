"""Recalcula métricas desde predicciones guardadas; no reabre el CSV test."""
from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT / "src"))

import joblib
import numpy as np
import pandas as pd

from heladas_imata.config import FEATURES, load_config


def manual_metrics(y: np.ndarray, p: np.ndarray) -> dict:
    pred = (p >= 0.5).astype(int)
    tn = int(((y == 0) & (pred == 0)).sum())
    fp = int(((y == 0) & (pred == 1)).sum())
    fn = int(((y == 1) & (pred == 0)).sum())
    tp = int(((y == 1) & (pred == 1)).sum())
    recall = tp / (tp + fn)
    specificity = tn / (tn + fp)
    return {"tn": tn, "fp": fp, "fn": fn, "tp": tp,
            "balanced_accuracy": (recall + specificity) / 2,
            "recall_helada": recall, "especificidad_no_helada": specificity,
            "f1_no_helada": 2 * tn / (2 * tn + fp + fn),
            "f1_helada": 2 * tp / (2 * tp + fp + fn),
            "brier": float(np.mean((p - y) ** 2))}


def main() -> None:
    mdir = PROJECT / "reports" / "metrics"
    pred = pd.read_csv(mdir / "test_predicciones.csv")
    saved = pd.read_csv(mdir / "test_final.csv").set_index("modelo")
    coverage = pd.read_csv(mdir / "test_cobertura.csv")
    meta = json.loads((PROJECT / "models" / "logistica_imata_v1.json").read_text(encoding="utf-8"))
    opening = json.loads((mdir / "test_apertura.json").read_text(encoding="utf-8"))
    assert len(pred) == 545 and len(coverage) == 547 and int(coverage.eligible.sum()) == 545
    assert len(saved) == 6 and pred.y.sum() == 380
    assert pd.to_datetime(pred.target_date).between("2023-01-01", "2024-06-30").all()
    assert (pd.to_datetime(pred.target_date) - pd.to_datetime(pred.emission_date)).eq(pd.Timedelta(days=1)).all()
    assert pred.target_date.is_unique
    assert meta["features_ordered"] == FEATURES and meta["decision_threshold"] == 0.5
    assert opening["single_use"] and opening["config_sha256"] == hashlib.sha256(
        (PROJECT / "configs" / "experimento.json").read_bytes()).hexdigest()
    y = pred.y.to_numpy(dtype=int)
    maximum = 0.0
    for name, row in saved.iterrows():
        p = pred[f"p_{name}"].to_numpy(dtype=float)
        assert np.isfinite(p).all() and ((0 <= p) & (p <= 1)).all()
        assert np.array_equal((p >= 0.5).astype(int), pred[f"pred_{name}"].to_numpy(dtype=int))
        fresh = manual_metrics(y, p)
        maximum = max(maximum, *(abs(float(row[key]) - value) for key, value in fresh.items()))
        assert int(row.n_train) == 2715 and int(row.n_test) == 545
    assert maximum < 1e-12

    model_path = PROJECT / "models" / "logistica_imata_v1.joblib"
    digest = hashlib.sha256(model_path.read_bytes()).hexdigest()
    assert digest == meta["model_sha256"] == opening["model_sha256"]
    pipeline = joblib.load(model_path)
    assert list(pipeline.named_steps) == ["imputer", "scale", "model"]
    assert pipeline.named_steps["imputer"].n_features_in_ == 12
    assert pipeline.named_steps["scale"].n_features_in_ == 12
    assert pipeline.named_steps["model"].coef_.shape == (1, 12)
    config = load_config()
    classifier = pipeline.named_steps["model"]
    assert classifier.random_state == config["seed"] and classifier.max_iter == 1000
    print(f"6 métricas reproducidas desde predicciones guardadas; diferencia máxima {maximum:.3g}")
    print("Pipeline joblib íntegro: imputador, escalador, logística; 12 X; SHA-256 coincide")


if __name__ == "__main__":
    main()
