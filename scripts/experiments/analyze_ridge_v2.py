"""Validación avanzada pretest de Ridge extendida.

Incluye residuos, corrección de sesgo predeclarada, intervalos split-conformal
empíricos, XAI algebraico y coherencia con la logística oficial. Nunca carga
el periodo reservado.
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import mean_absolute_error, mean_squared_error

from heladas_imata.config import FEATURES, PROJECT
from heladas_imata.data import load_pretest
from heladas_imata.features import aggregate_daily, build_examples

SEED = 42
YEARS = [2019, 2020, 2021, 2022]
OUT = PROJECT / "reports" / "experiments" / "multimodel_v2"


def extended(raw):
    daily = aggregate_daily(raw)
    data = raw.copy()
    data["date"] = pd.to_datetime(data.FECHA.astype(str), format="%Y%m%d")
    hourly = data.groupby("date").agg(hourly_temp_std_t=("TEMP", "std"), hourly_rh_std_t=("HR", "std"))
    result = pd.DataFrame(index=daily.index)
    result["tmin_delta1"] = daily.tmin_t - daily.tmin_lag1
    result["tmin_delta2"] = daily.tmin_t - daily.tmin_lag2
    result["tmin_std3"] = daily.tmin_t.rolling(3, min_periods=2).std()
    result["temp_range_t"] = daily.tmax_t - daily.tmin_t
    result["rh_std3"] = daily.rh_t.rolling(3, min_periods=2).std()
    result["rain_sum3"] = daily.rain_t.rolling(3, min_periods=1).sum()
    result["rain_sum7"] = daily.rain_t.rolling(7, min_periods=1).sum()
    return result.join(hourly)


def ridge_pipeline():
    return Pipeline([("imputer", SimpleImputer(strategy="median")), ("scale", StandardScaler()), ("model", Ridge(alpha=1.0))])


def logistic_pipeline():
    return Pipeline([("imputer", SimpleImputer(strategy="median")), ("scale", StandardScaler()), ("model", LogisticRegression(max_iter=1000, random_state=SEED))])


def quantile(values, coverage):
    values = np.sort(np.asarray(values, dtype=float))
    rank = int(np.ceil((len(values) + 1) * coverage)) - 1
    return float(values[min(max(rank, 0), len(values) - 1)])


def fit_predict(train, valid, cols):
    model = ridge_pipeline()
    model.fit(train[cols], train.target_min_c)
    return model, model.predict(valid[cols])


def metrics(y, p):
    return {"mae": float(mean_absolute_error(y, p)), "rmse": float(np.sqrt(mean_squared_error(y, p))), "bias": float(np.mean(p - y)), "n": len(y)}


def main():
    raw = load_pretest()
    base = build_examples(raw)
    daily = aggregate_daily(raw)
    extra = extended(raw)
    frame = base.copy()
    for col in extra.columns:
        frame[col] = extra.reindex(frame.index)[col]
    frame["target_min_c"] = daily.tmin_t.shift(-1).loc[frame.index].to_numpy(dtype=float)
    cols = FEATURES + list(extra.columns)
    oof, intervals, xai_rows, coherence = [], [], [], []
    for year in YEARS:
        train = frame.loc[frame.index.year < year]
        valid = frame.loc[frame.index.year == year]
        calibration_year = year - 1
        fit_train = train.loc[train.index.year < calibration_year]
        calibration = train.loc[train.index.year == calibration_year]
        calibration_model, calibration_pred = fit_predict(fit_train, calibration, cols)
        # Sesgo definido como predicción menos observación; se resta de la salida.
        calibration_resid = calibration_pred - calibration.target_min_c.to_numpy()
        bias = float(np.mean(calibration_resid))
        q = quantile(np.abs(calibration_resid), 0.9)
        model, pred = fit_predict(train, valid, cols)
        corrected = pred - bias
        y = valid.target_min_c.to_numpy(dtype=float)
        p_low, p_high = pred - q, pred + q
        p_low_c, p_high_c = corrected - q, corrected + q
        logit = logistic_pipeline(); logit.fit(train[FEATURES], train.y); p_frost = logit.predict_proba(valid[FEATURES])[:, 1]
        for date, obs, raw_p, corr_p, lo, hi, loc, hic, prob in zip(valid.index, y, pred, corrected, p_low, p_high, p_low_c, p_high_c, p_frost):
            class_frost = prob >= 0.5
            reg_frost = raw_p <= 0
            oof.append({"emission_date": date.date(), "target_date": (date + pd.Timedelta(days=1)).date(), "fold_anio": year, "observed_min_c": obs, "ridge_pred_c": raw_p, "ridge_corrected_c": corr_p, "residual_raw_c": raw_p - obs, "residual_corrected_c": corr_p - obs, "p_logistica": prob, "classification_frost": int(class_frost), "regression_frost": int(reg_frost), "month": (date + pd.Timedelta(days=1)).month, "target_range": "below_-5" if obs < -5 else "-5_to_-2" if obs < -2 else "-2_to_0" if obs < 0 else "0_to_2" if obs <= 2 else "above_2"})
            intervals.append({"fold_anio": year, "target_date": (date + pd.Timedelta(days=1)).date(), "observed_min_c": obs, "pred_c": raw_p, "corrected_pred_c": corr_p, "lower_c": lo, "upper_c": hi, "lower_corrected_c": loc, "upper_corrected_c": hic, "covered_raw": int(lo <= obs <= hi), "covered_corrected": int(loc <= obs <= hic), "width_c": hi - lo, "width_corrected_c": hic - loc, "calibration_n": len(calibration), "q90_c": q})
        prep = model.named_steps
        imputed = prep["imputer"].transform(valid[cols]); transformed = prep["scale"].transform(imputed)
        coef = prep["model"].coef_.ravel(); intercept = float(np.asarray(prep["model"].intercept_).ravel()[0]); names = cols
        raw_coef = coef / prep["scale"].scale_
        for row_i, date in enumerate(valid.index):
            contributions = raw_coef * (imputed[row_i] - prep["scale"].mean_)
            recon = intercept + float(contributions.sum())
            xai_rows.append({"fold_anio": year, "emission_date": date.date(), "prediction_c": float(pred[row_i]), "reconstructed_c": recon, "max_abs_error_c": abs(float(pred[row_i]) - recon), "intercept_c": intercept, "top_positive": names[int(np.argmax(contributions))], "top_negative": names[int(np.argmin(contributions))]})
        coh = pd.DataFrame(oof).query("fold_anio == @year")
        for _, row in coh.iterrows():
            cls_err = int(row.classification_frost != (row.observed_min_c <= 0))
            reg_err = int(row.regression_frost != (row.observed_min_c <= 0))
            coherence.append({"fold_anio": year, "emission_date": row.emission_date, "case": "both_frost" if row.classification_frost and row.regression_frost else "both_no_frost" if not row.classification_frost and not row.regression_frost else "classification_frost_regression_no" if row.classification_frost else "classification_no_regression_frost", "observed_frost": int(row.observed_min_c <= 0), "classification_error": cls_err, "regression_threshold_error": reg_err, "observed_min_c": row.observed_min_c, "ridge_pred_c": row.ridge_pred_c, "p_logistica": row.p_logistica})
    oof_df, int_df, xai_df, coh_df = map(pd.DataFrame, (oof, intervals, xai_rows, coherence))
    oof_df.to_csv(OUT / "ridge_oof_predictions.csv", index=False); int_df.to_csv(OUT / "ridge_intervals_by_date.csv", index=False); xai_df.to_csv(OUT / "ridge_xai_reconstruction.csv", index=False); coh_df.to_csv(OUT / "ridge_coherence_cases.csv", index=False)
    by_year = oof_df.groupby("fold_anio").apply(lambda g: pd.Series({**metrics(g.observed_min_c.to_numpy(), g.ridge_pred_c.to_numpy()), "mae_corrected": mean_absolute_error(g.observed_min_c, g.ridge_corrected_c), "bias_corrected": (g.ridge_corrected_c - g.observed_min_c).mean()}), include_groups=False).reset_index(); by_year.to_csv(OUT / "ridge_residuals_by_year.csv", index=False)
    by_month = oof_df.groupby("month").apply(lambda g: pd.Series({"n": len(g), "mae": mean_absolute_error(g.observed_min_c, g.ridge_pred_c), "bias": (g.ridge_pred_c - g.observed_min_c).mean(), "rmse": np.sqrt(mean_squared_error(g.observed_min_c, g.ridge_pred_c))}), include_groups=False).reset_index(); by_month.to_csv(OUT / "ridge_residuals_by_month.csv", index=False)
    by_range = oof_df.groupby("target_range").apply(lambda g: pd.Series({"n": len(g), "mae": mean_absolute_error(g.observed_min_c, g.ridge_pred_c), "bias": (g.ridge_pred_c - g.observed_min_c).mean()}), include_groups=False).reset_index(); by_range.to_csv(OUT / "ridge_residuals_by_range.csv", index=False)
    interval_summary = int_df.groupby("fold_anio").agg(coverage_raw=("covered_raw", "mean"), coverage_corrected=("covered_corrected", "mean"), width_raw=("width_c", "mean"), width_corrected=("width_corrected_c", "mean"), q90_c=("q90_c", "first"), n=("covered_raw", "size")).reset_index(); interval_summary.to_csv(OUT / "ridge_interval_summary.csv", index=False)
    coherence_summary = coh_df.groupby("case").agg(n=("case", "size"), classification_errors=("classification_error", "sum"), regression_threshold_errors=("regression_threshold_error", "sum")).reset_index(); coherence_summary.to_csv(OUT / "ridge_coherence_summary.csv", index=False)
    xai_summary = {"max_abs_reconstruction_error_c": float(xai_df.max_abs_error_c.max()), "mean_abs_reconstruction_error_c": float(xai_df.max_abs_error_c.mean()), "n_rows": len(xai_df)}; (OUT / "ridge_xai_summary.json").write_text(json.dumps(xai_summary, indent=2), encoding="utf-8")
    output_names = [p.name for p in OUT.glob("ridge_*.csv")] + ["ridge_xai_summary.json"]
    digest = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
    manifest = {"script": digest(Path(__file__)), "config": digest(PROJECT / "configs" / "ridge_v2.json"), "outputs": {name: digest(OUT / name) for name in sorted(output_names)}, "test_used": False, "external_validation_used": False}
    (OUT / "ridge_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print("Análisis avanzado Ridge completado:", len(oof_df), "predicciones OOF pretest")


if __name__ == "__main__":
    main()
