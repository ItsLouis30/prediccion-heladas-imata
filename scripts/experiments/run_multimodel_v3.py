"""Piloto V3 solo pretest; no carga ni escribe el test o modelos de inferencia."""
from __future__ import annotations

import hashlib
import json
import platform
import time
from pathlib import Path

import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import HuberRegressor, LogisticRegression
from sklearn.metrics import (accuracy_score, balanced_accuracy_score, brier_score_loss,
                             confusion_matrix, f1_score, mean_absolute_error,
                             mean_squared_error, r2_score, recall_score)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from heladas_imata.config import FEATURES, PROJECT
from heladas_imata.data import load_pretest
from heladas_imata.ridge_v2 import RIDGE_FEATURES, build_ridge_frame, ridge_pipeline


CONFIG_PATH = PROJECT / "configs" / "multimodel_v3.json"
OUT = PROJECT / "reports" / "experiments" / "multimodel_v3"


def digest(path: Path) -> str:
    sha = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            sha.update(block)
    return sha.hexdigest()


def scaled_logistic(**kwargs) -> Pipeline:
    return Pipeline([("imputer", SimpleImputer(strategy="median")),
                     ("scale", StandardScaler()),
                     ("model", LogisticRegression(max_iter=1000, random_state=42, **kwargs))])


def class_metrics(y: np.ndarray, p: np.ndarray) -> dict:
    label = (p >= 0.5).astype(int)
    tn, fp, fn, tp = confusion_matrix(y, label, labels=[0, 1]).ravel()
    return {"accuracy": float(accuracy_score(y, label)),
            "balanced_accuracy": float(balanced_accuracy_score(y, label)),
            "recall_helada": float(recall_score(y, label, zero_division=0)),
            "especificidad_no_helada": float(tn / (tn + fp)),
            "f1_helada": float(f1_score(y, label, pos_label=1, zero_division=0)),
            "f1_no_helada": float(f1_score(y, label, pos_label=0, zero_division=0)),
            "brier": float(brier_score_loss(y, p)),
            "tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)}


def reg_metrics(y: np.ndarray, pred: np.ndarray) -> dict:
    below = y < 0
    near = np.abs(y) <= 2
    return {"mae": float(mean_absolute_error(y, pred)),
            "rmse": float(np.sqrt(mean_squared_error(y, pred))),
            "r2": float(r2_score(y, pred)), "bias_pred_minus_obs": float(np.mean(pred - y)),
            "mae_below_zero": float(mean_absolute_error(y[below], pred[below])),
            "mae_near_threshold": float(mean_absolute_error(y[near], pred[near])),
            "n_below_zero": int(below.sum()), "n_near_threshold": int(near.sum())}


def main() -> None:
    config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    years = config["validation_emission_years"]
    assert years == [2019, 2020, 2021, 2022]
    assert config["decision_threshold"] == 0.5
    raw = load_pretest()  # descarta FECHA >= 20230101 antes de la agregación
    assert raw.FECHA.max() < 20230101
    frame = build_ridge_frame(raw)
    assert len(frame) == 2715
    assert (frame.index + pd.Timedelta(days=1) < pd.Timestamp("2023-01-01")).all()
    frame["temp_humidity_interaction"] = frame.tmin_t * frame.rh_t
    physical_features = FEATURES + ["temp_range_t", "tmin_delta1", "temp_humidity_interaction"]
    assert set(physical_features).issubset(frame.columns)

    class_rows: list[dict] = []
    reg_rows: list[dict] = []
    started = time.perf_counter()
    for year in years:
        train = frame.loc[frame.index.year < year]
        valid = frame.loc[frame.index.year == year]
        assert len(train) > 0 and len(valid) > 0
        assert (train.index < pd.Timestamp(f"{year}-01-01")).all()
        assert (valid.index.year == year).all()
        assert (train.index + pd.Timedelta(days=1) <= valid.index.min()).all()
        y_class = valid.y.to_numpy(dtype=int)
        y_reg = valid.target_min_c.to_numpy(dtype=float)
        classifiers = {
            "logistica_oficial_reproducida": (FEATURES, scaled_logistic()),
            "logistica_balanceada_12": (FEATURES, scaled_logistic(class_weight="balanced")),
            "logistica_fisica_15": (physical_features, scaled_logistic()),
            "hgb_12": (FEATURES, Pipeline([
                ("imputer", SimpleImputer(strategy="median")),
                ("model", HistGradientBoostingClassifier(max_iter=150, max_leaf_nodes=15,
                                                           l2_regularization=1.0, random_state=42))])),
        }
        for name, (columns, pipeline) in classifiers.items():
            t0 = time.perf_counter()
            pipeline.fit(train[columns], train.y)
            probability = pipeline.predict_proba(valid[columns])[:, 1]
            class_rows.append({"fold_anio": year, "modelo": name,
                               "n_train": len(train), "n_valid": len(valid),
                               "n_positive": int(y_class.sum()), "n_features": len(columns),
                               "fit_seconds": time.perf_counter() - t0,
                               **class_metrics(y_class, probability)})
        for name, probability in {
            "persistencia": valid.persist.to_numpy(dtype=float),
            "climatologia_mensual": valid.month.map(
                (train.groupby("month").y.sum() + 20 * train.y.mean()) /
                (train.groupby("month").y.count() + 20)).fillna(train.y.mean()).to_numpy(dtype=float),
        }.items():
            class_rows.append({"fold_anio": year, "modelo": name,
                               "n_train": len(train), "n_valid": len(valid),
                               "n_positive": int(y_class.sum()), "n_features": 0,
                               "fit_seconds": 0.0, **class_metrics(y_class, probability)})

        regressors = {
            "ridge_v2_reproducida": ridge_pipeline(),
            "huber_21": Pipeline([("imputer", SimpleImputer(strategy="median")),
                                  ("scale", StandardScaler()),
                                  ("model", HuberRegressor(epsilon=1.35, alpha=0.0001, max_iter=500))]),
        }
        for name, pipeline in regressors.items():
            t0 = time.perf_counter()
            pipeline.fit(train[RIDGE_FEATURES], train.target_min_c)
            pred = pipeline.predict(valid[RIDGE_FEATURES])
            reg_rows.append({"fold_anio": year, "modelo": name,
                             "n_train": len(train), "n_valid": len(valid),
                             "fit_seconds": time.perf_counter() - t0,
                             **reg_metrics(y_reg, pred)})
        for name, pred in {
            "persistencia": valid.tmin_t.to_numpy(dtype=float),
            "climatologia_mensual": pd.Index((valid.index + pd.Timedelta(days=1)).month).map(
                train.assign(target_month=(train.index + pd.Timedelta(days=1)).month)
                .groupby("target_month").target_min_c.mean()).fillna(train.target_min_c.mean()).to_numpy(dtype=float),
        }.items():
            reg_rows.append({"fold_anio": year, "modelo": name,
                             "n_train": len(train), "n_valid": len(valid),
                             "fit_seconds": 0.0, **reg_metrics(y_reg, pred)})

    OUT.mkdir(parents=True, exist_ok=True)
    classification = pd.DataFrame(class_rows)
    regression = pd.DataFrame(reg_rows)
    classification.to_csv(OUT / "classification_by_fold.csv", index=False)
    regression.to_csv(OUT / "regression_by_fold.csv", index=False)
    class_means = classification.groupby("modelo")[["accuracy", "balanced_accuracy", "recall_helada",
                                                     "especificidad_no_helada", "f1_helada", "f1_no_helada", "brier"]].mean()
    reg_means = regression.groupby("modelo")[["mae", "rmse", "r2", "bias_pred_minus_obs",
                                               "mae_below_zero", "mae_near_threshold"]].mean()
    class_means.to_csv(OUT / "classification_summary.csv")
    reg_means.to_csv(OUT / "regression_summary.csv")
    reference_c = pd.read_csv(PROJECT / "reports" / "experiments" / "multimodel_v2" / "classification_by_fold.csv")
    for year in years:
        old = reference_c.loc[(reference_c.fold_anio == year) & (reference_c.modelo == "logistica_oficial"), "balanced_accuracy"].item()
        new = classification.loc[(classification.fold_anio == year) & (classification.modelo == "logistica_oficial_reproducida"), "balanced_accuracy"].item()
        assert abs(old - new) < 1e-10, f"La línea base oficial no coincide en {year}"
    reference_r = pd.read_csv(PROJECT / "reports" / "experiments" / "multimodel_v2" / "regression_by_fold.csv")
    for year in years:
        old = reference_r.loc[(reference_r.fold_anio == year) & (reference_r.modelo == "ridge_extendida"), "mae"].item()
        new = regression.loc[(regression.fold_anio == year) & (regression.modelo == "ridge_v2_reproducida"), "mae"].item()
        assert abs(old - new) < 1e-10, f"La línea base Ridge no coincide en {year}"
    summary = {"config_version": config["protocol_version"], "n_pretest": len(frame),
               "validation_emission_years": years, "python": platform.python_version(),
               "pandas": pd.__version__, "sklearn": sklearn.__version__,
               "classification_baseline_reproduced": True, "ridge_baseline_reproduced": True,
               "historical_test_used": False, "external_labels_used": False,
               "elapsed_seconds": time.perf_counter() - started}
    (OUT / "summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    paths = ["classification_by_fold.csv", "regression_by_fold.csv", "classification_summary.csv",
             "regression_summary.csv", "summary.json"]
    manifest = {"script_sha256": digest(Path(__file__)), "config_sha256": digest(CONFIG_PATH),
                "source_sha256": digest(PROJECT / config["source"]),
                "outputs": {name: digest(OUT / name) for name in paths},
                "historical_test_used": False, "external_labels_used": False}
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"n_pretest": len(frame), "classification_ba": class_means.balanced_accuracy.to_dict(),
                      "regression_mae_c": reg_means.mae.to_dict(), "seconds": summary["elapsed_seconds"]},
                     ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
