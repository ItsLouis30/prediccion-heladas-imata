"""Genera figuras del piloto pretest a partir de sus CSV ya calculados."""
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd

from heladas_imata.config import PROJECT

OUT = PROJECT / "reports" / "experiments" / "multimodel_v2"
FIG = OUT / "figures"


def main():
    FIG.mkdir(parents=True, exist_ok=True)
    cls = pd.read_csv(OUT / "classification_by_fold.csv")
    reg = pd.read_csv(OUT / "regression_by_fold.csv")
    coh = pd.read_csv(OUT / "coherence_by_fold.csv")
    order = ["persistencia", "logistica_oficial", "logistica_extendida", "random_forest_extendida", "hist_gradient_boosting", "svc_rbf", "climatologia_mensual"]
    pivot = cls.pivot(index="fold_anio", columns="modelo", values="balanced_accuracy").reindex(columns=[x for x in order if x in cls.modelo.unique()])
    ax = pivot.plot(marker="o", figsize=(10, 5), ylim=(0.45, 1.0), title="Clasificación: balanced accuracy por fold pretest")
    ax.set_xlabel("Año de validación"); ax.set_ylabel("Balanced accuracy"); ax.grid(alpha=.25); ax.legend(fontsize=8)
    ax.figure.tight_layout(); ax.figure.savefig(FIG / "classification_balanced_accuracy.png", dpi=160); plt.close(ax.figure)
    pivot = reg.pivot(index="fold_anio", columns="modelo", values="mae")
    ax = pivot.plot(marker="o", figsize=(10, 5), title="Regresión: MAE de temperatura mínima t+1 por fold")
    ax.set_xlabel("Año de validación"); ax.set_ylabel("MAE (°C)"); ax.grid(alpha=.25); ax.legend(fontsize=8)
    ax.figure.tight_layout(); ax.figure.savefig(FIG / "regression_mae.png", dpi=160); plt.close(ax.figure)
    mean_coh = coh.groupby("regresor").agreement_class_vs_temp.mean().sort_values()
    ax = mean_coh.plot(kind="barh", figsize=(8, 4), color="#5DA9E9", title="Coherencia clasificación–temperatura estimada")
    ax.set_xlim(0, 1); ax.set_xlabel("Proporción de acuerdos"); ax.set_ylabel(""); ax.grid(axis="x", alpha=.25)
    ax.figure.tight_layout(); ax.figure.savefig(FIG / "regression_classification_coherence.png", dpi=160); plt.close(ax.figure)


if __name__ == "__main__":
    main()
