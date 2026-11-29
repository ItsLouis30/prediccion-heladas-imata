"""Pilotos pretest independientes de clasificación y regresión para Imata.

No carga el periodo reservado, no escribe artefactos oficiales y ajusta cada
transformación dentro del fold temporal correspondiente.
"""
from __future__ import annotations

import json
import hashlib
import platform
import time
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor, RandomForestClassifier, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import accuracy_score, balanced_accuracy_score, brier_score_loss, confusion_matrix, f1_score, mean_absolute_error, mean_squared_error, r2_score, recall_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

from heladas_imata.config import FEATURES, PROJECT, load_config
from heladas_imata.data import load_pretest
from heladas_imata.features import aggregate_daily, build_examples

SEED = 42
YEARS = [2019, 2020, 2021, 2022]
OUT = PROJECT / "reports" / "experiments" / "multimodel_v2"


def pipeline(model, scale: bool = False):
    steps = [("imputer", SimpleImputer(strategy="median"))]
    if scale:
        steps.append(("scale", StandardScaler()))
    steps.append(("model", model))
    return Pipeline(steps)


def extra_features(raw: pd.DataFrame) -> pd.DataFrame:
    data = raw.copy()
    data["date"] = pd.to_datetime(data.FECHA.astype(str), format="%Y%m%d")
    hourly = data.groupby("date").agg(hourly_temp_std_t=("TEMP", "std"), hourly_rh_std_t=("HR", "std"))
    daily = aggregate_daily(raw)
    result = pd.DataFrame(index=daily.index)
    result["tmin_delta1"] = daily.tmin_t - daily.tmin_lag1
    result["tmin_delta2"] = daily.tmin_t - daily.tmin_lag2
    result["tmin_std3"] = daily.tmin_t.rolling(3, min_periods=2).std()
    result["temp_range_t"] = daily.tmax_t - daily.tmin_t
    result["rh_std3"] = daily.rh_t.rolling(3, min_periods=2).std()
    result["rain_sum3"] = daily.rain_t.rolling(3, min_periods=1).sum()
    result["rain_sum7"] = daily.rain_t.rolling(7, min_periods=1).sum()
    return result.join(hourly)


def make_frame(raw: pd.DataFrame) -> tuple[pd.DataFrame, list[str]]:
    base = build_examples(raw)
    daily = aggregate_daily(raw)
    extra = extra_features(raw).reindex(base.index)
    frame = base.copy()
    for name in extra.columns:
        frame[name] = extra[name]
    frame["target_min_c"] = daily.tmin_t.shift(-1).loc[base.index].to_numpy(dtype=float)
    return frame, FEATURES + list(extra.columns)


def classification_models():
    return {
        "logistica_oficial": pipeline(LogisticRegression(max_iter=1000, random_state=SEED), True),
        "logistica_extendida": pipeline(LogisticRegression(max_iter=1000, random_state=SEED), True),
        "random_forest_extendida": pipeline(RandomForestClassifier(n_estimators=200, min_samples_leaf=10, n_jobs=1, random_state=SEED)),
        "hist_gradient_boosting": pipeline(HistGradientBoostingClassifier(max_iter=150, max_leaf_nodes=15, l2_regularization=1.0, random_state=SEED)),
        "svc_rbf": pipeline(SVC(C=1.0, gamma="scale", probability=True, random_state=SEED), True),
    }


def class_metrics(y, p):
    pred = (p >= 0.5).astype(int)
    tn, fp, fn, tp = confusion_matrix(y, pred, labels=[0, 1]).ravel()
    return {"accuracy": float(accuracy_score(y, pred)), "balanced_accuracy": float(balanced_accuracy_score(y, pred)), "recall_helada": float(recall_score(y, pred, zero_division=0)), "especificidad_no_helada": float(tn / (tn + fp)) if tn + fp else None, "f1_helada": float(f1_score(y, pred, pos_label=1, zero_division=0)), "f1_no_helada": float(f1_score(y, pred, pos_label=0, zero_division=0)), "brier": float(brier_score_loss(y, p)), "tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)}


def regression_models():
    return {"ridge_extendida": pipeline(Ridge(alpha=1.0), True), "random_forest_extendida": pipeline(RandomForestRegressor(n_estimators=200, min_samples_leaf=10, n_jobs=1, random_state=SEED)), "hist_gradient_boosting": pipeline(HistGradientBoostingRegressor(max_iter=150, max_leaf_nodes=15, l2_regularization=1.0, random_state=SEED))}


def regression_metrics(y, p):
    near = np.abs(y) <= 2
    below = y < 0
    return {"mae": float(mean_absolute_error(y, p)), "rmse": float(np.sqrt(mean_squared_error(y, p))), "r2": float(r2_score(y, p)), "bias_pred_minus_obs": float(np.mean(p - y)), "n_below_zero": int(below.sum()), "mae_below_zero": float(mean_absolute_error(y[below], p[below])) if below.any() else None, "mae_near_threshold": float(mean_absolute_error(y[near], p[near])) if near.any() else None}


def climatology(train: pd.DataFrame, valid: pd.DataFrame):
    means = train.assign(target_month=(train.index + pd.Timedelta(days=1)).month).groupby("target_month").target_min_c.mean()
    overall = float(train.target_min_c.mean())
    months = (valid.index + pd.Timedelta(days=1)).month
    return months.map(means).fillna(overall).to_numpy(dtype=float)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    started = time.perf_counter()
    raw = load_pretest()
    frame, ext_features = make_frame(raw)
    class_rows, reg_rows, coherence_rows = [], [], []
    class_models = classification_models()
    reg_models = regression_models()
    for year in YEARS:
        train = frame.loc[frame.index.year < year]
        valid = frame.loc[frame.index.year == year]
        y_class = valid.y.to_numpy(dtype=int)
        y_reg = valid.target_min_c.to_numpy(dtype=float)
        p_persist = valid.persist.to_numpy(dtype=float)
        p_logistic = None
        for name, model in class_models.items():
            cols = FEATURES if name == "logistica_oficial" else ext_features
            t0 = time.perf_counter()
            model.fit(train[cols], train.y)
            p = model.predict_proba(valid[cols])[:, 1]
            class_rows.append({"fold_anio": year, "modelo": name, "n_train": len(train), "n_valid": len(valid), "features": "official_12" if name == "logistica_oficial" else "extended_21", "fit_seconds": time.perf_counter() - t0, **class_metrics(y_class, p)})
            if name == "logistica_oficial":
                p_logistic = p
        class_rows.append({"fold_anio": year, "modelo": "persistencia", "n_train": len(train), "n_valid": len(valid), "features": "none", "fit_seconds": 0.0, **class_metrics(y_class, p_persist)})
        p_clim_class = (valid.month.map((train.groupby("month").y.sum() + 20 * train.y.mean()) / (train.groupby("month").y.count() + 20)).fillna(train.y.mean()).to_numpy(dtype=float))
        class_rows.append({"fold_anio": year, "modelo": "climatologia_mensual", "n_train": len(train), "n_valid": len(valid), "features": "train_only", "fit_seconds": 0.0, **class_metrics(y_class, p_clim_class)})
        for name, p in {"persistencia": valid.tmin_t.to_numpy(dtype=float), "climatologia_mensual": climatology(train, valid)}.items():
            reg_rows.append({"fold_anio": year, "modelo": name, "n_train": len(train), "n_valid": len(valid), "features": "tmin_t" if name == "persistencia" else "train_only", **regression_metrics(y_reg, p)})
        for name, model in reg_models.items():
            t0 = time.perf_counter()
            model.fit(train[ext_features], train.target_min_c)
            p = model.predict(valid[ext_features])
            reg_rows.append({"fold_anio": year, "modelo": name, "n_train": len(train), "n_valid": len(valid), "features": "extended_21", "fit_seconds": time.perf_counter() - t0, **regression_metrics(y_reg, p)})
            coherence_rows.append({"fold_anio": year, "regresor": name, "classification_model": "logistica_oficial", "n_valid": len(valid), "agreement_class_vs_temp": float(np.mean((p <= 0) == (p_logistic >= 0.5))), "mean_probability": float(np.mean(p_logistic)), "mean_predicted_min_c": float(np.mean(p))})
    class_df, reg_df, coh_df = pd.DataFrame(class_rows), pd.DataFrame(reg_rows), pd.DataFrame(coherence_rows)
    class_df.to_csv(OUT / "classification_by_fold.csv", index=False)
    reg_df.to_csv(OUT / "regression_by_fold.csv", index=False)
    coh_df.to_csv(OUT / "coherence_by_fold.csv", index=False)
    class_df.groupby("modelo")[["accuracy", "balanced_accuracy", "recall_helada", "especificidad_no_helada", "f1_helada", "f1_no_helada", "brier"]].agg(["mean", "std"]).round(8).to_csv(OUT / "classification_summary.csv")
    reg_df.groupby("modelo")[["mae", "rmse", "r2", "bias_pred_minus_obs", "mae_below_zero", "mae_near_threshold"]].agg(["mean", "std"]).round(8).to_csv(OUT / "regression_summary.csv")
    config = json.loads((PROJECT / "configs" / "multimodel_v2.json").read_text(encoding="utf-8"))
    summary = {"python": platform.python_version(), "pandas": pd.__version__, "n_examples": len(frame), "features_official": FEATURES, "features_extended": ext_features, "elapsed_seconds": time.perf_counter() - started, "classification_success_rule": config["classification_success_rule"], "regression_success_rule": config["regression_success_rule"], "test_used_for_selection": False}
    (OUT / "summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    tracked = ["classification_by_fold.csv", "classification_summary.csv", "regression_by_fold.csv", "regression_summary.csv", "coherence_by_fold.csv", "summary.json"]
    def digest(path: Path) -> str:
        return hashlib.sha256(path.read_bytes()).hexdigest()
    manifest = {"script": digest(Path(__file__)), "config": digest(PROJECT / "configs" / "multimodel_v2.json"), "outputs": {name: digest(OUT / name) for name in tracked}, "test_used_for_selection": False}
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Piloto completado: {len(frame)} ejemplos pretest; resultados en {OUT}")


if __name__ == "__main__":
    main()
