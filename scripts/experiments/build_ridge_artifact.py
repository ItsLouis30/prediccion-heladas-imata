"""Reproduce Ridge en un área aislada; no sustituye el artefacto de inferencia."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

import joblib
import pandas as pd

from heladas_imata.config import PROJECT
from heladas_imata.data import load_pretest
from heladas_imata.ridge_v2 import RIDGE_FEATURES, RIDGE_MODEL_VERSION, build_ridge_frame, ridge_pipeline


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    # Una reproducción futura queda aislada y no sobrescribe los artefactos de inferencia.
    output = PROJECT / "models" / "reproduccion" / "ridge_v2"
    output.mkdir(parents=True, exist_ok=True)
    frame = build_ridge_frame(load_pretest())
    model = ridge_pipeline()
    model.fit(frame[RIDGE_FEATURES], frame.target_min_c)
    model_path = output / "ridge_imata_v2_exp1.joblib"
    joblib.dump(model, model_path)
    interval_summary = pd.read_csv(PROJECT / "reports" / "experiments" / "multimodel_v2" / "ridge_interval_summary.csv")
    q90 = float(interval_summary.loc[interval_summary.fold_anio == 2022, "q90_c"].iloc[0])
    units = {name: ("°C" if name.startswith("t") or "temp" in name else "%" if name.startswith("rh") else "mm" if name.startswith("rain") else "adimensional") for name in RIDGE_FEATURES}
    metadata = {"model_version": RIDGE_MODEL_VERSION, "training_scope": "pretest objectives before 2023-01-01", "n_train": len(frame), "features_ordered": RIDGE_FEATURES, "feature_units": units, "alpha": 1.0, "seed": 42, "interval_method": "temporal empirical residual interval; model is refit after calibration, not conventional split conformal", "interval_coverage_target": 0.9, "interval_q90_c": q90, "calibration_reference": "2022 fold calibration residuals from 2015-2021 fit", "limitations": ["Pretest-only experimental model", "No independent post-2024 validation", "Empirical interval has no formal coverage guarantee under temporal dependence", "Temperature contributions are predictive decomposition, not causal effects"], "joblib_sha256": digest(model_path)}
    metadata_path = output / "ridge_imata_v2_exp1.json"
    metadata_path.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Ridge experimental serializado: {model_path}")


if __name__ == "__main__":
    main()
