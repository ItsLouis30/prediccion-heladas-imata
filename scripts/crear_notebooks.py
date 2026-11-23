"""Regenera los notebooks de fase 1. No crea ni ejecuta evaluación final."""
from __future__ import annotations

from pathlib import Path
import nbformat as nbf

PROJECT = Path(__file__).resolve().parents[1]
OUT = PROJECT / "notebooks"
OUT.mkdir(exist_ok=True)
if (PROJECT / "reports" / "metrics" / "test_apertura.json").exists():
    raise RuntimeError("La fase 2 ya abrió el test: no regenerar notebooks ni borrar sus salidas")

SETUP = '''from pathlib import Path
import sys
PROJECT = Path.cwd()
if PROJECT.name == "notebooks":
    PROJECT = PROJECT.parent
if PROJECT.name != "prediccion_heladas_imata":
    raise RuntimeError("Ejecutar desde la raíz del repositorio o notebooks/")
sys.path.insert(0, str(PROJECT / "src"))'''


def notebook(name: str, cells: list[tuple[str, str]]) -> None:
    nb = nbf.v4.new_notebook()
    nb.cells = [nbf.v4.new_markdown_cell(source) if kind == "md" else nbf.v4.new_code_cell(source)
                for kind, source in cells]
    nb.metadata = {"kernelspec": {"display_name": "Python (heladas Imata)", "language": "python", "name": "heladas-imata"},
                   "language_info": {"name": "python"}}
    nbf.write(nb, OUT / name)


notebook("01_definicion_problema.ipynb", [
    ("md", "# 1. Definición del problema\n\n**Objetivo:** formalizar la clasificación de helada horaria observada en la fecha siguiente del CSV SENAMHI. **PDF docente:** fase 1, p. 1.\n\nUna predicción se emite conceptualmente después de completar la fecha `t` del CSV, utilizando solo X hasta `t`. `y=1` cuando al menos una TEMP horaria válida de `t+1` es ≤0 °C; `y=0` en otro caso con cobertura ≥20 h. La zona horaria y latencia del producto no están confirmadas: el análisis es retrospectivo, no una alerta oficial."),
    ("code", SETUP + '\nfrom heladas_imata.config import FEATURES, load_config\nprint("Problema: clasificación binaria; horizonte: siguiente fecha del CSV")\nprint("Características:", FEATURES)\nprint("Test reservado desde:", load_config()["test_start"])'),
    ("md", "**Criterios de éxito:** balanced accuracy media sobre cuatro folds cronológicos, frente a persistencia; reportar recall, especificidad, F1 de ambas clases y Brier. No optimizar solo accuracy. **Conclusión de etapa:** la pregunta, horizonte, etiqueta y X quedan fijados antes del test. La relación con ODS 13 es el conocimiento de condiciones frías en la sierra peruana; no se infieren daños agrícolas ni causalidad climática."),
])

notebook("02_recoleccion_datos.ipynb", [
    ("md", "# 2. Recolección y auditoría de fuente\n\n**Objetivo:** comprobar procedencia, periodo, calidad y cobertura previa al test. **PDF docente:** fase 2, p. 2. Fuente: [SENAMHI datos abiertos](https://www.datosabiertos.gob.pe/dataset/variables-meteorologicas-de-las-estaciones-autom%C3%A1ticas-de-intercambio-internacional-servicio). La carga del paquete descarta fechas desde 2023 antes de agregarlas."),
    ("code", SETUP + '\nfrom heladas_imata.data import load_pretest\nraw = load_pretest()\nprint("Filas pretest:", len(raw))\nprint("Fechas:", raw.FECHA.min(), raw.FECHA.max())\nprint("Horas faltantes por variable:")\nprint(raw[["TEMP", "HR", "PP"]].isna().sum())\nprint("Horas duplicadas:", raw.duplicated(["FECHA", "HORA"]).sum())'),
    ("code", 'from IPython.display import display, Image\nfor name in ["temperaturas_pretest.png", "faltantes_clases_pretest.png", "frecuencia_heladas_pretest.png"]:\n    display(Image(filename=str(PROJECT / "reports" / "figures" / name)))'),
    ("md", "**Interpretación:** la distribución muestra lecturas bajo y sobre 0 °C; los nulos no son uniformes entre años (interrupción extensa en 2016). El gráfico de clases corresponde a pares diarios elegibles, no a todas las horas. La fuente no prueba zona horaria ni latencia de publicación. **Conclusión:** la serie permite un estudio retrospectivo delimitado a Imata; revisar `docs/01_analisis_ciclo_vida_profesora.md` y la auditoría anterior."),
])

notebook("03_preparacion_datos.ipynb", [
    ("md", "# 3. Preparación e ingeniería de características\n\n**Objetivo:** construir una fila por fecha `t` y verificar X e y sin fuga. **PDF docente:** fase 3, pp. 2–4. Se aplica el umbral original de ≥20 TEMP en `t` y `t+1`. Imputación y escalado se aprenden solo dentro de cada fold, nunca aquí sobre toda la serie."),
    ("code", SETUP + '\nfrom heladas_imata.data import load_pretest\nfrom heladas_imata.features import aggregate_daily, build_examples\nfrom heladas_imata.config import FEATURES\nraw = load_pretest()\ndaily = aggregate_daily(raw)\nexamples = build_examples(raw)\nprint("Días:", len(daily), "Pares elegibles:", len(examples))\nprint("Orden X:", examples[FEATURES].columns.tolist())\nprint("Nulos X:")\nprint(examples[FEATURES].isna().sum())\nprint("Etiquetas:", examples.y.value_counts().to_dict())'),
    ("code", 'from IPython.display import display, Image\ndisplay(Image(filename=str(PROJECT / "reports" / "figures" / "evolucion_pretest.png")))'),
    ("md", "**Interpretación:** algunos rezagos son nulos, por lo que el pipeline estimará medianas en entrenamiento. La variación anual y el corte de cobertura impiden considerar todos los días como equivalentes. Los lag se calculan con `shift` hacia atrás; la etiqueta se deriva solo de `t+1`. **Conclusión:** 12 X congeladas, ninguna temperatura futura como predictor. No se usa SMOTE ni se eliminan variables por correlación, porque cambiaría el piloto ya congelado."),
])

notebook("04_division_cronologica.ipynb", [
    ("md", "# 4. División cronológica\n\n**Objetivo:** mostrar entrenamiento creciente y test reservado. **PDF docente:** fase 4, pp. 4–5; validación cruzada opcional, pp. 7–8. El `train_test_split` aleatorio estratificado del ejemplo docente se adapta a fechas ordenadas para evitar información futura."),
    ("code", SETUP + '\nfrom heladas_imata.data import load_pretest\nfrom heladas_imata.features import build_examples\nfrom heladas_imata.config import load_config\nimport pandas as pd\nexamples = build_examples(load_pretest())\nfor year in load_config()["validation_years"]:\n    train = examples.loc[examples.index.year < year]\n    valid = examples.loc[examples.index.year == year]\n    assert train.index.max() < valid.index.min()\n    print(year, "train", len(train), "valid", len(valid), "positivos", int(valid.y.sum()), "negativos", int((valid.y==0).sum()))\nassert (examples.index + pd.Timedelta(days=1) < pd.Timestamp("2023-01-01")).all()'),
    ("md", "**Interpretación:** cada año de validación sucede estrictamente a su entrenamiento. El test 2023–2024-06 no se carga ni se describe estadísticamente. **Conclusión:** la evaluación del periodo reservado exige autorización en la fase 2; la validación actual solo estima desempeño en 2019–2022."),
])

notebook("05_seleccion_entrenamiento.ipynb", [
    ("md", "# 5–6. Selección y entrenamiento\n\n**Objetivo:** mostrar los tres algoritmos tradicionales y baselines con la configuración congelada. **PDF docente:** fase 5, pp. 5–6; fase 6, pp. 6–7. El ejemplo se limita al primer fold para verificar que `fit` y la inferencia funcionan; la comparación completa se hace en el notebook 06."),
    ("code", SETUP + '\nfrom heladas_imata.data import load_pretest\nfrom heladas_imata.features import build_examples\nfrom heladas_imata.models import candidates, baseline_probabilities\nfrom heladas_imata.config import FEATURES\nexamples = build_examples(load_pretest())\ntrain = examples.loc[examples.index.year < 2019]\nvalid = examples.loc[examples.index.year == 2019]\nfor name, model in candidates().items():\n    model.fit(train[FEATURES], train.y)\n    print(name, "probabilidad mínima/máxima:", model.predict_proba(valid[FEATURES])[:,1].min(), model.predict_proba(valid[FEATURES])[:,1].max())\nprint("Baselines:", list(baseline_probabilities(train, valid)))'),
    ("md", "**Interpretación:** las probabilidades son salidas del primer fold, no resultados del test. La logística escala dentro de su pipeline; árboles usan imputación sin escalado. **Conclusión:** los tres modelos pueden entrenarse con las 12 X congeladas; la selección se basará en BA media de los cuatro folds, no en esta inspección."),
])

notebook("06_validacion_comparacion.ipynb", [
    ("md", "# 7. Evaluación mediante validación cronológica\n\n**Objetivo:** reproducir los cuatro folds y comparar con baselines. **PDF docente:** evaluación, pp. 8–9; tablas de métricas, p. 14. BA, especificidad y Brier son adiciones metodológicas locales. **Fase 8 (pp. 10–11):** se documenta la optimización de hiperparámetros, pero no se ejecuta porque el piloto quedó congelado antes del test."),
    ("code", SETUP + '\nfrom heladas_imata.data import load_pretest\nfrom heladas_imata.features import build_examples\nfrom heladas_imata.evaluation import validate\nexamples = build_examples(load_pretest())\nresults = validate(examples)\nprint(results[["fold_anio", "modelo", "n_train", "n_valid", "balanced_accuracy", "brier"]].to_string(index=False))\nprint("Medias no ponderadas:")\nprint(results.groupby("modelo")[["balanced_accuracy", "brier"]].mean().round(6))'),
    ("code", 'from IPython.display import display, Image\nfor name in ["balanced_accuracy_folds.png", "brier_modelos.png", "calibracion_logistica_pretest.png", "confusion_logistica_2022.png"]:\n    display(Image(filename=str(PROJECT / "reports" / "figures" / name)))'),
    ("md", "**Interpretación:** logística BA media 0,847681 frente a 0,788100 de persistencia, con ventaja en 4/4 años. Brier 0,074005 frente a 0,104201 de climatología mensual. La matriz de 2022 muestra errores de ambas clases; las medias no sustituyen la revisión anual. No se ha calibrado de nuevo ni modificado el umbral 0,5. **Conclusión:** logística seleccionada antes del test; la prueba final sigue pendiente."),
])

if not (PROJECT / "reports" / "metrics" / "test_apertura.json").exists():
 notebook("07_evaluacion_final_PENDIENTE.ipynb", [
    ("md", "# 7. Evaluación final — PENDIENTE DE FASE 2\n\n**PDF docente:** fase 7, pp. 8–9. Este notebook documenta la evaluación del conjunto no visto, pero **no contiene código para cargar o examinar el test**. La fase actual solo permite validar 2019–2022. Consulte `../proyecto_final_heladas_imata/05_plan_evaluacion_final.md` desde el workspace para el protocolo preespecificado."),
    ("code", 'raise RuntimeError("TEST FINAL SELLADO: la fase 2 requiere autorización explícita; este notebook no carga datos 2023–2024-06")'),
    ("md", "**Pendiente:** después de autorizar fase 2, implementar carga controlada, ajustar pipeline final en 2015–2022, evaluar una sola vez fechas objetivo 2023–2024-06 y publicar todos los resultados. No sustituir esta celda por una ejecución accidental. No hay métricas de test en este repositorio."),
 ])

notebook("08_interpretabilidad_pretest.ipynb", [
    ("md", "# Interpretabilidad descriptiva pretest\n\n**Objetivo:** inspeccionar coeficientes de la logística en el primer fold, sin usar el test. Relacionado con la trazabilidad de la fase 10 docente, pp. 12–13, y la selección de modelos interpretables, pp. 5–6. Esta explicación es una buena práctica adicional; el PDF no prescribe coeficientes estandarizados para este caso."),
    ("code", SETUP + '\nfrom heladas_imata.data import load_pretest\nfrom heladas_imata.features import build_examples\nfrom heladas_imata.models import candidates\nfrom heladas_imata.explainability import standardized_coefficients\nfrom heladas_imata.config import FEATURES\nexamples = build_examples(load_pretest())\ntrain = examples.loc[examples.index.year < 2019]\nmodel = candidates()["logistica"]\nmodel.fit(train[FEATURES], train.y)\ncoefficients = standardized_coefficients(model)\nprint(coefficients.sort_values("coeficiente_estandarizado").to_string(index=False))'),
    ("code", 'import matplotlib.pyplot as plt\nfrom IPython.display import display, Image\ndisplay(Image(filename=str(PROJECT / "reports" / "figures" / "coeficientes_logistica_pretest.png")))\nvalid = examples.loc[examples.index.year == 2019].head(3)\nprint("Primeras tres fechas de validación 2019; ejemplos no seleccionados por resultado:")\nprint(valid[["y"]].assign(probabilidad=model.predict_proba(valid[FEATURES])[:,1]).to_string())'),
    ("md", "**Interpretación:** el signo muestra asociación condicional en este modelo y conjunto de entrenamiento; no prueba causalidad. Las temperaturas y sus rezagos están correlacionados, así que coeficientes individuales pueden ser inestables. No se eliminan variables ni se cambia el modelo por esta inspección. **Conclusión:** esta explicación sirve para defender el modelo, no para afirmar procesos meteorológicos causales o daños agrícolas."),
])

print(f"Creados 8 notebooks en {OUT}")
