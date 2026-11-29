"""Figuras del piloto V3 a partir de métricas pretest ya guardadas."""
from __future__ import annotations

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

from heladas_imata.config import PROJECT


OUT = PROJECT / "reports" / "experiments" / "multimodel_v3"
FIG = OUT / "figures"


def main() -> None:
    classification = pd.read_csv(OUT / "classification_by_fold.csv")
    regression = pd.read_csv(OUT / "regression_by_fold.csv")
    FIG.mkdir(parents=True, exist_ok=True)
    colors = {"logistica_oficial_reproducida": "#315d85", "logistica_balanceada_12": "#ad3e3e",
              "logistica_fisica_15": "#448c73", "hgb_12": "#b88b45",
              "ridge_v2_reproducida": "#315d85", "huber_21": "#ad3e3e"}
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.2))
    for name in ["logistica_oficial_reproducida", "logistica_balanceada_12", "logistica_fisica_15", "hgb_12"]:
        rows = classification[classification.modelo.eq(name)]
        axes[0].plot(rows.fold_anio, rows.balanced_accuracy, marker="o", color=colors[name], label=name)
        axes[1].plot(rows.fold_anio, rows.brier, marker="o", color=colors[name], label=name)
    axes[0].set(ylabel="Balanced accuracy ↑", title="Clasificación por año de emisión", xticks=[2019, 2020, 2021, 2022])
    axes[1].set(ylabel="Brier ↓", title="Calidad de probabilidades", xticks=[2019, 2020, 2021, 2022])
    axes[0].legend(fontsize=7, loc="lower right")
    fig.tight_layout(); fig.savefig(FIG / "clasificacion_folds.png", dpi=160); plt.close(fig)

    fig, axes = plt.subplots(1, 2, figsize=(10.5, 4))
    subset = classification[classification.modelo.isin(["logistica_oficial_reproducida", "logistica_balanceada_12"])]
    grouped = subset.groupby("modelo")[["recall_helada", "especificidad_no_helada"]].mean()
    grouped.T.plot.bar(ax=axes[0], color=[colors[name] for name in grouped.index], rot=0)
    axes[0].set(ylabel="Proporción ↑", ylim=(0, 1), title="Intercambio entre clases")
    for name in ["ridge_v2_reproducida", "huber_21"]:
        rows = regression[regression.modelo.eq(name)]
        axes[1].plot(rows.fold_anio, rows.mae, marker="o", color=colors[name], label=name)
    axes[1].set(ylabel="MAE (°C) ↓", title="Regresión por año de emisión", xticks=[2019, 2020, 2021, 2022])
    axes[1].legend(fontsize=8)
    fig.tight_layout(); fig.savefig(FIG / "intercambio_y_regresion.png", dpi=160); plt.close(fig)
    print(f"Figuras V3: {FIG}")


if __name__ == "__main__":
    main()
