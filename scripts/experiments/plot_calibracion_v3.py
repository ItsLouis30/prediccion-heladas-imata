"""Figuras pretest del umbral temporal y calibración Platt."""
from __future__ import annotations

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from heladas_imata.config import PROJECT


OUT = PROJECT / "reports" / "experiments" / "multimodel_v3_calibracion"
FIG = OUT / "figures"


def main() -> None:
    outer = pd.read_csv(OUT / "outer_by_fold.csv")
    predictions = pd.read_csv(OUT / "outer_predictions.csv")
    FIG.mkdir(parents=True, exist_ok=True)
    colors = {"oficial_05": "#315d85", "umbral_temporal": "#a84d44", "platt_temporal": "#448c73"}

    fig, axes = plt.subplots(1, 2, figsize=(11, 4.3))
    for name in colors:
        rows = outer.loc[outer.modelo.eq(name)]
        axes[0].plot(rows.fold_anio, rows.balanced_accuracy, marker="o", label=name, color=colors[name])
        axes[1].plot(rows.fold_anio, rows.recall_helada, marker="o", label=name, color=colors[name])
    axes[0].set(title="Balanced accuracy por fold", ylabel="Balanced accuracy ↑", xticks=[2019, 2020, 2021, 2022], ylim=(0.78, 0.9))
    axes[1].set(title="Recall de helada por fold", ylabel="Recall ↑", xticks=[2019, 2020, 2021, 2022], ylim=(0.86, 0.97))
    axes[0].legend(fontsize=8)
    fig.tight_layout(); fig.savefig(FIG / "balanced_accuracy_recall.png", dpi=160); plt.close(fig)

    fig, axes = plt.subplots(1, 2, figsize=(10.5, 4.3))
    for name in ("oficial_05", "platt_temporal"):
        rows = outer.loc[outer.modelo.eq(name)]
        axes[0].plot(rows.fold_anio, rows.brier, marker="o", label=name, color=colors[name])
    axes[0].set(title="Brier por fold", ylabel="Brier ↓", xticks=[2019, 2020, 2021, 2022])
    axes[0].legend(fontsize=8)
    bins = np.linspace(0, 1, 11)
    for column, label, color in [("p_official", "Oficial", colors["oficial_05"]),
                                 ("p_platt", "Platt temporal", colors["platt_temporal"])]:
        grouped = predictions.groupby(pd.cut(predictions[column], bins, include_lowest=True), observed=True).agg(
            probability=(column, "mean"), observed=("y", "mean"), n=("y", "size"))
        axes[1].plot(grouped.probability, grouped.observed, marker="o", label=label, color=color)
    axes[1].plot([0, 1], [0, 1], linestyle="--", color="#777777", label="Ideal")
    axes[1].set(title="Frecuencia observada por decil pretest", xlabel="Probabilidad media", ylabel="Frecuencia", xlim=(0, 1), ylim=(0, 1))
    axes[1].legend(fontsize=8)
    fig.tight_layout(); fig.savefig(FIG / "brier_calibracion.png", dpi=160); plt.close(fig)
    print(f"Figuras: {FIG}")


if __name__ == "__main__":
    main()
