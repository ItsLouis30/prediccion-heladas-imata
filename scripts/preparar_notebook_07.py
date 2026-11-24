"""Sustituye el bloqueo de fase 1 por la evaluación autorizada de fase 2.

No ejecuta la evaluación ni lee el test. Ejecutar una sola vez antes de abrirlo.
"""
from __future__ import annotations

from pathlib import Path

import nbformat as nbf

project = Path(__file__).resolve().parents[1]
path = project / "notebooks" / "07_evaluacion_final_PENDIENTE.ipynb"
opening = project / "reports" / "metrics" / "test_apertura.json"
if opening.exists():
    raise RuntimeError("El test ya fue abierto; no reescribir el notebook 07")
old = nbf.read(path, as_version=4)
codes = [c for c in old.cells if c.cell_type == "code"]
if len(codes) != 1 or codes[0].execution_count is not None or codes[0].outputs:
    raise RuntimeError("El notebook 07 ya no está sellado como se esperaba")

nb = nbf.v4.new_notebook()
nb.metadata = old.metadata
nb.cells = [
    nbf.v4.new_markdown_cell(
        "# 7. Evaluación final autorizada — apertura única del test\n\n"
        "**Objetivo:** entrenar los tres algoritmos congelados con todos los pares elegibles "
        "cuyos objetivos son anteriores a 2023 y evaluar una sola vez objetivos 2023-01-01 "
        "a 2024-06-30. **PDF docente:** fase 7, pp. 8–9. La ejecución de la primera celda "
        "de código crea `reports/metrics/test_apertura.json` antes de leer las etiquetas "
        "reservadas; cualquier ejecución posterior falla. Esta apertura es metodológicamente "
        "irreversible. El CSV debe existir en `data/raw/`; se obtiene con `scripts/data/descargar_datos.py`."
    ),
    nbf.v4.new_code_cell(
        "from pathlib import Path\nimport subprocess, sys\n"
        "PROJECT = Path.cwd()\n"
        "if PROJECT.name == 'notebooks': PROJECT = PROJECT.parent\n"
        "assert PROJECT.name == 'prediccion_heladas_imata'\n"
        "script = PROJECT / 'scripts' / 'evaluar_test_final.py'\n"
        "completed = subprocess.run([sys.executable, str(script)], cwd=PROJECT, "
        "capture_output=True, text=True)\n"
        "print(completed.stdout)\n"
        "if completed.stderr: print(completed.stderr)\n"
        "completed.check_returncode()"
    ),
    nbf.v4.new_markdown_cell(
        "## Resultados primarios\n\nLa regresión logística permanece como modelo principal "
        "por selección **pretest**; esta tabla no se usa para elegir otro algoritmo. "
        "Balanced accuracy mide ambas clases y Brier mide la calidad de probabilidades "
        "(menor es mejor). `TN, FP, FN, TP` siguen la clase positiva helada."
    ),
    nbf.v4.new_code_cell(
        "import pandas as pd\nfrom IPython.display import display\n"
        "m = pd.read_csv(PROJECT / 'reports' / 'metrics' / 'test_final.csv')\n"
        "display(m)\n"
        "r = m.set_index('modelo')\n"
        "print('Δ BA logística − persistencia:', "
        "r.loc['logistica','balanced_accuracy'] - r.loc['persistencia','balanced_accuracy'])\n"
        "print('Δ Brier climatología − logística:', "
        "r.loc['climatologia_mensual','brier'] - r.loc['logistica','brier'])"
    ),
    nbf.v4.new_markdown_cell(
        "## Cobertura, temporadas y errores\n\nEl umbral ≥20 h en `t` y `t+1` "
        "define una población evaluable retrospectiva; no se conoce la cobertura futura "
        "al emitir la predicción. Temporada de meses fríos: **mayo–septiembre**, "
        "fijada antes de abrir el test. El subconjunto de 24 h es un análisis de sensibilidad, "
        "sin reentrenar ni cambiar la conclusión primaria."
    ),
    nbf.v4.new_code_cell(
        "base = PROJECT / 'reports' / 'metrics'\n"
        "coverage = pd.read_csv(base / 'test_cobertura.csv')\n"
        "pred = pd.read_csv(base / 'test_predicciones.csv')\n"
        "print('Candidatos', len(coverage), 'elegibles', int(coverage.eligible.sum()), "
        "'excluidos', int((~coverage.eligible).sum()))\n"
        "print('Razones de exclusión:')\n"
        "display(coverage.loc[~coverage.eligible, 'reason'].value_counts())\n"
        "print('Clases del test:')\n"
        "display(pred.y.value_counts().sort_index())\n"
        "print('Subconjunto 24 h:')\n"
        "display(pd.read_csv(base / 'test_24horas.csv'))\n"
        "print('Temporadas:')\n"
        "display(pd.read_csv(base / 'test_temporadas.csv'))\n"
        "errors = pd.read_csv(base / 'test_errores_logistica.csv')\n"
        "print('Errores de logística por tipo:')\n"
        "display(errors.tipo.value_counts())\n"
        "display(errors[['target_date','tipo','target_min_c','tmin_t','p_logistica']].head(10))"
    ),
    nbf.v4.new_markdown_cell(
        "## Figuras\n\nLa matriz permite identificar FP y FN; los gráficos de métodos "
        "comparan cada métrica dentro de su propia escala. La calibración agrupa "
        "probabilidades en intervalos y muestra el tamaño de cada intervalo; las celdas "
        "pequeñas deben interpretarse con cautela."
    ),
    nbf.v4.new_code_cell(
        "from IPython.display import Image\n"
        "for name in ['test_confusion_logistica.png', 'test_modelos_baselines.png', "
        "'test_calibracion_logistica.png', 'test_temporadas_clases.png']:\n"
        "    display(Image(filename=str(PROJECT / 'reports' / 'figures' / name)))"
    ),
    nbf.v4.new_markdown_cell(
        "## Interpretación y conclusión\n\nLos valores observados se interpretan en "
        "`docs/04_evaluacion_final.md`, escrito después de esta única apertura. "
        "La etiqueta es helada detectada en lecturas horarias, no mínima continua "
        "ni daño agrícola. Zona horaria y latencia de publicación no confirmadas; "
        "el sistema no es una alerta en tiempo real. No se reelige modelo ni se ajustan "
        "características, hiperparámetros, umbral o divisiones a partir de este test."
    ),
]
nbf.write(nb, path)
print(f"Notebook autorizado preparado sin ejecutarlo: {path}")
