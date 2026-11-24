"""Reproduce los cuatro folds y gráficos sin abrir el test.

Desde el repositorio: python scripts/training/reproducir_validacion.py
"""
from __future__ import annotations

import json
import platform
import sys
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT / "src"))

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import sklearn

from heladas_imata.config import FEATURES
from heladas_imata.data import load_pretest
from heladas_imata.evaluation import validate
from heladas_imata.features import aggregate_daily, build_examples
from heladas_imata.models import candidates
from heladas_imata.explainability import standardized_coefficients


def figure_data(daily: pd.DataFrame, examples: pd.DataFrame, raw: pd.DataFrame) -> None:
    out = PROJECT / "reports" / "figures"
    out.mkdir(parents=True, exist_ok=True)
    plt.style.use("seaborn-v0_8-whitegrid")
    fig, ax = plt.subplots(figsize=(8, 4))
    ax.hist(raw.TEMP.dropna(), bins=np.arange(-18, 20, 1), color="#315d85")
    ax.axvline(0, color="#ad3e3e", linestyle="--", label="0 °C")
    ax.set(xlabel="Temperatura horaria (°C)", ylabel="Lecturas", title="Imata: temperatura horaria, 2015–2022")
    ax.legend(); fig.tight_layout(); fig.savefig(out / "temperaturas_pretest.png", dpi=160); plt.close(fig)

    fig, ax = plt.subplots(figsize=(9, 4))
    daily.tmin_t.resample("MS").mean().plot(ax=ax, color="#315d85", linewidth=1)
    ax.axhline(0, color="#ad3e3e", linestyle="--")
    ax.set(xlabel="Fecha del CSV", ylabel="Media mensual de Tmin horaria (°C)",
           title="Evolución de la mínima horaria observada, 2015–2022")
    fig.tight_layout(); fig.savefig(out / "evolucion_pretest.png", dpi=160); plt.close(fig)

    fig, axes = plt.subplots(1, 2, figsize=(10, 4))
    raw[["TEMP", "HR", "PP"]].isna().sum().plot.bar(ax=axes[0], color="#56768e")
    axes[0].set(xlabel="Variable", ylabel="Horas nulas", title="Datos faltantes")
    examples.y.value_counts().reindex([0, 1], fill_value=0).plot.bar(ax=axes[1], color=["#9ab6bd", "#315d85"])
    axes[1].set(xlabel="Etiqueta (0: sin detección; 1: helada)", ylabel="Pares diarios", title="Balance de clases")
    fig.tight_layout(); fig.savefig(out / "faltantes_clases_pretest.png", dpi=160); plt.close(fig)

    annual = examples.groupby(examples.index.year).y.agg(["mean", "count"])
    fig, ax = plt.subplots(figsize=(8, 4))
    annual["mean"].plot.bar(ax=ax, color="#315d85")
    ax.set(xlabel="Año de emisión t", ylabel="Fracción de pares con helada en t+1",
           title="Frecuencia anual en pares elegibles, 2015–2022", ylim=(0, 1))
    fig.tight_layout(); fig.savefig(out / "frecuencia_heladas_pretest.png", dpi=160); plt.close(fig)


def figure_validation(metrics: pd.DataFrame) -> None:
    out = PROJECT / "reports" / "figures"
    pivot = metrics.pivot(index="fold_anio", columns="modelo", values="balanced_accuracy")
    fig, ax = plt.subplots(figsize=(10, 4.5))
    for name in ["logistica", "arbol", "random_forest", "persistencia", "mayoria", "climatologia_mensual"]:
        ax.plot(pivot.index, pivot[name], marker="o", label=name)
    ax.set(xlabel="Año de validación", ylabel="Balanced accuracy", title="Validación cronológica, 2019–2022", xticks=list(pivot.index), ylim=(0.45, 1.0))
    ax.legend(ncol=3, fontsize=8); fig.tight_layout(); fig.savefig(out / "balanced_accuracy_folds.png", dpi=160); plt.close(fig)

    means = metrics.groupby("modelo").brier.mean().sort_values()
    fig, ax = plt.subplots(figsize=(8, 4))
    means.plot.bar(ax=ax, color="#315d85")
    ax.set(xlabel="Método", ylabel="Brier medio (menor es mejor)", title="Probabilidades en cuatro folds")
    fig.tight_layout(); fig.savefig(out / "brier_modelos.png", dpi=160); plt.close(fig)

    selected = metrics.loc[(metrics.modelo == "logistica") & (metrics.fold_anio == 2022)].iloc[0]
    matrix = np.array([[selected.tn, selected.fp], [selected.fn, selected.tp]], dtype=int)
    fig, ax = plt.subplots(figsize=(4.6, 4))
    ax.imshow(matrix, cmap="Blues")
    for (i, j), value in np.ndenumerate(matrix):
        ax.text(j, i, str(value), ha="center", va="center",
                color="white" if value > matrix.max() / 2 else "black")
    ax.set(xticks=[0, 1], yticks=[0, 1], xticklabels=["No helada", "Helada"],
           yticklabels=["No helada", "Helada"], xlabel="Predicción", ylabel="Real",
           title="Logística, validación 2022")
    fig.tight_layout(); fig.savefig(out / "confusion_logistica_2022.png", dpi=160); plt.close(fig)


def figure_calibration_and_explanation(examples: pd.DataFrame) -> None:
    out = PROJECT / "reports" / "figures"
    outcomes, probabilities = [], []
    for year in (2019, 2020, 2021, 2022):
        train = examples.loc[examples.index.year < year]
        valid = examples.loc[examples.index.year == year]
        model = candidates()["logistica"]
        model.fit(train[FEATURES], train.y)
        outcomes.extend(valid.y.to_numpy())
        probabilities.extend(model.predict_proba(valid[FEATURES])[:, 1])
        if year == 2019:
            coefficients = standardized_coefficients(model).set_index("caracteristica").coeficiente_estandarizado.sort_values()
            fig, ax = plt.subplots(figsize=(8, 5))
            coefficients.plot.barh(ax=ax, color="#315d85")
            ax.set(xlabel="Coeficiente estandarizado (log-odds)",
                   title="Logística entrenada en 2015–2018; asociación, no causalidad")
            fig.tight_layout(); fig.savefig(out / "coeficientes_logistica_pretest.png", dpi=160); plt.close(fig)
    frame = pd.DataFrame({"y": outcomes, "p": probabilities})
    frame["bin"] = pd.cut(frame.p, bins=np.linspace(0, 1, 11), include_lowest=True)
    bins = frame.groupby("bin", observed=False).agg(predicha=("p", "mean"), observada=("y", "mean"), n=("y", "size")).dropna()
    fig, ax = plt.subplots(figsize=(5, 5))
    ax.plot([0, 1], [0, 1], "--", color="gray", label="Calibración ideal")
    ax.plot(bins.predicha, bins.observada, marker="o", color="#315d85", label="Logística, validación")
    ax.set(xlabel="Probabilidad media predicha", ylabel="Frecuencia observada",
           title="Calibración descriptiva, folds 2019–2022", xlim=(0, 1), ylim=(0, 1))
    ax.legend(); fig.tight_layout(); fig.savefig(out / "calibracion_logistica_pretest.png", dpi=160); plt.close(fig)


def main() -> None:
    raw = load_pretest()
    daily = aggregate_daily(raw)
    examples = build_examples(raw)
    results = validate(examples)
    metrics_dir = PROJECT / "reports" / "metrics"
    metrics_dir.mkdir(parents=True, exist_ok=True)
    results.to_csv(metrics_dir / "validacion_por_fold.csv", index=False, encoding="utf-8")
    summary = {"n_examples_pretest": len(examples), "features": FEATURES,
               "n_examples_by_year": {str(k): int(v) for k, v in examples.groupby(examples.index.year).size().items()},
               "mean_metrics_unweighted_by_fold": results.groupby("modelo")[["balanced_accuracy", "recall_helada", "especificidad_no_helada", "f1_no_helada", "f1_helada", "brier"]].mean().round(6).to_dict("index"),
               "versions": {"python": platform.python_version(), "numpy": np.__version__, "pandas": pd.__version__, "scikit_learn": sklearn.__version__, "matplotlib": matplotlib.__version__},
               "test_evaluated": False}
    (metrics_dir / "validacion_resumen.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    figure_data(daily, examples, raw)
    figure_validation(results)
    figure_calibration_and_explanation(examples)
    print(results[["fold_anio", "modelo", "balanced_accuracy", "brier"]].to_string(index=False))
    print("Test final no evaluado.")


if __name__ == "__main__":
    main()
