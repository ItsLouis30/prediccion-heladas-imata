"""Figuras de validación avanzada Ridge, solo con resultados pretest."""
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd

from heladas_imata.config import PROJECT

OUT = PROJECT / "reports" / "experiments" / "multimodel_v2"
FIG = OUT / "figures"


def main():
    FIG.mkdir(parents=True, exist_ok=True)
    oof = pd.read_csv(OUT / "ridge_oof_predictions.csv", parse_dates=["target_date"])
    ints = pd.read_csv(OUT / "ridge_intervals_by_date.csv", parse_dates=["target_date"])
    by_month = pd.read_csv(OUT / "ridge_residuals_by_month.csv")
    by_year = pd.read_csv(OUT / "ridge_residuals_by_year.csv")
    fig, ax = plt.subplots(figsize=(9, 5)); ax.hist(oof.residual_raw_c, bins=35, color="#5DA9E9", edgecolor="white"); ax.axvline(0, color="#0F2747", lw=1.5); ax.set(title="Ridge: distribución de residuos OOF", xlabel="Predicción − observación (°C)", ylabel="Frecuencia"); fig.tight_layout(); fig.savefig(FIG / "ridge_residual_distribution.png", dpi=160); plt.close(fig)
    fig, ax = plt.subplots(figsize=(9, 5)); ax.plot(by_month.month, by_month.bias, marker="o", label="Sesgo"); ax.bar(by_month.month, by_month.mae, alpha=.25, label="MAE (°C)"); ax.axhline(0, color="#0F2747", lw=1); ax.set(title="Ridge: error por mes objetivo", xlabel="Mes", ylabel="°C"); ax.legend(); ax.grid(alpha=.2); fig.tight_layout(); fig.savefig(FIG / "ridge_monthly_errors.png", dpi=160); plt.close(fig)
    fig, ax = plt.subplots(figsize=(9, 5)); ax.scatter(oof.observed_min_c, oof.ridge_pred_c, s=8, alpha=.25, color="#1E4E8C"); lo, hi = oof.observed_min_c.min(), oof.observed_min_c.max(); ax.plot([lo, hi], [lo, hi], "--", color="#E85D75"); ax.set(title="Ridge: temperatura mínima observada y estimada", xlabel="Observada (°C)", ylabel="Estimada (°C)"); ax.grid(alpha=.2); fig.tight_layout(); fig.savefig(FIG / "ridge_observed_predicted.png", dpi=160); plt.close(fig)
    fig, ax = plt.subplots(figsize=(9, 5)); ax.plot(by_year.fold_anio, by_year.bias, marker="o", label="Sesgo sin corregir"); ax.plot(by_year.fold_anio, by_year.bias_corrected, marker="o", label="Sesgo corregido"); ax.axhline(0, color="#0F2747", lw=1); ax.set(title="Ridge: sesgo por fold", xlabel="Año de validación", ylabel="Predicción − observación (°C)"); ax.legend(); ax.grid(alpha=.2); fig.tight_layout(); fig.savefig(FIG / "ridge_bias_by_fold.png", dpi=160); plt.close(fig)
    coverage = ints.groupby("fold_anio").agg(raw=("covered_raw", "mean"), corrected=("covered_corrected", "mean"), width=("width_c", "mean")).reset_index(); fig, ax = plt.subplots(figsize=(9, 5)); ax.plot(coverage.fold_anio, coverage.raw, marker="o", label="Cobertura sin corrección"); ax.plot(coverage.fold_anio, coverage.corrected, marker="o", label="Cobertura corregida"); ax.axhline(.9, color="#E85D75", linestyle="--", label="Objetivo 90 %"); ax.set(title="Intervalos empíricos por fold", xlabel="Año de validación", ylabel="Cobertura"); ax.set_ylim(0, 1); ax.legend(); ax.grid(alpha=.2); fig.tight_layout(); fig.savefig(FIG / "ridge_interval_coverage.png", dpi=160); plt.close(fig)


if __name__ == "__main__":
    main()
