# Fase 8 — Optimización temporal de regresión logística

**Estado:** experimento terminado en la rama `experiment/hyperparameter-tuning`. **Dictamen B: OPTIMIZACIÓN SIN MEJORA MATERIAL.** El modelo oficial, el test final y sus métricas permanecen intactos. Esta fase corresponde a la búsqueda de hiperparámetros descrita en las páginas 10–11 del [análisis del ciclo de vida docente](01_analisis_ciclo_vida_profesora.md), adaptada a una serie temporal.

## Diseño congelado antes de la búsqueda

El protocolo y la regla de decisión se fijaron en [hyperparameter_tuning_experimental.json](../configs/hyperparameter_tuning_experimental.json) antes de ejecutar el script. Se compararon **20 configuraciones** de regresión logística: `C ∈ {0,01; 0,1; 1; 10; 100}`, penalización L1 o L2, `class_weight=None` o `balanced`, solver `liblinear`, `max_iter=1000`, semilla 42 y umbral fijo 0,5. Se usaron el mismo `SimpleImputer(median)` y `StandardScaler` del pipeline oficial, ajustados en cada tramo de entrenamiento. El baseline oficial conserva su solver y parámetros originales (`LogisticRegression(max_iter=1000, random_state=42)`). No se añadieron otras familias de modelos.

**Regla interna:** descartar configuraciones cuyo Brier medio interno exceda el Brier del baseline interno en más de 0,01. De las restantes, seleccionar mayor balanced accuracy media; desempatar por menor desviación estándar poblacional de balanced accuracy, menor Brier, menor `C`, L2 antes de L1 y `None` antes de `balanced`. El año externo no interviene en esta decisión.

**Regla de recomendación:** considerar prometedora la optimización solo si la mejora media externa de balanced accuracy es ≥0,01, mejora al menos 3 de 4 años, ningún año cae más de 0,02 y el Brier medio no empeora más de 0,005. Esta regla evita recomendar un procedimiento más complejo por una variación marginal.

## Datos, baseline y folds

`load_pretest()` descarta el material reservado antes de cualquier cálculo. `build_examples()` verifica que todas las fechas objetivo sean anteriores a 2023-01-01 y conserva exactamente **2 715** ejemplos con las 12 X congeladas. El baseline reproducido en los cuatro folds coincidió con `reports/metrics/validacion_por_fold.csv`: diferencia máxima de balanced accuracy **0** y de Brier menor que `1e-16`. La media de cuatro folds es **no ponderada**.

Los folds externos validan 2019, 2020, 2021 y 2022, cada uno entrenando únicamente en años anteriores. Dentro del entrenamiento de cada año externo se validan expansivamente 2017 hasta el año anterior: **2, 3, 4 y 5 folds internos**, respectivamente. Cada fold interno tiene positivos y negativos. El archivo [folds.csv](../reports/experiments/hyperparameter_tuning/folds.csv) registra fechas, tamaños y clases. Se realizaron **280 ajustes internos de candidatos** y ocho ajustes externos (cuatro originales y cuatro seleccionados); los ajustes del baseline interno se registraron aparte. No se usaron etiquetas de 2023–2024.

## Resultados externos anidados

| Año | Configuración interna elegida (`C`, penalización, peso) | BA original | BA optimizada | Δ BA | Brier original | Brier optimizada |
|---|---|---:|---:|---:|---:|---:|
| 2019 | 1, L2, None | 0,834824 | 0,829373 | −0,005452 | 0,084763 | 0,085185 |
| 2020 | 1, L1, None | 0,849728 | 0,853718 | +0,003989 | 0,079219 | 0,079139 |
| 2021 | 10, L2, None | 0,853458 | 0,855188 | +0,001730 | 0,070699 | 0,070277 |
| 2022 | 10, L2, None | 0,852713 | 0,852713 | 0 | 0,061338 | 0,060729 |
| **Media no ponderada** | — | **0,847681** | **0,847748** | **+0,000067** | **0,074005** | **0,073832** |

La diferencia media de Brier (optimizada menos original) fue **−0,000172**. La balanced accuracy mejoró en **2** folds, empeoró en **1** y empató en **1**. La especificidad media descendió ligeramente de **0,773357** a **0,772587**, mientras el recall de helada medio subió de **0,922005** a **0,922908**. En 2019, la versión optimizada redujo FN de 25 a 24 pero aumentó FP de 16 a 17; su balanced accuracy y Brier empeoraron. En 2022 la matriz de confusión fue idéntica, pese a una pequeña reducción de Brier. Las matrices completas, F1 y tiempos están en [outer_results.csv](../reports/experiments/hyperparameter_tuning/outer_results.csv). No hay base para declarar significación estadística con solo cuatro años externos.

Las configuraciones no fueron estables: se seleccionaron tres combinaciones distintas, ninguna con `class_weight='balanced'`. La búsqueda completa tardó aproximadamente **9 segundos** en el entorno local; el tiempo de ajuste del procedimiento no incluye por sí solo el coste de búsqueda interna, por lo que no debe compararse solo el `fit_seconds` externo. Los gráficos [balanced_accuracy_folds.png](../reports/experiments/hyperparameter_tuning/balanced_accuracy_folds.png) y [brier_folds.png](../reports/experiments/hyperparameter_tuning/brier_folds.png) muestran la comparación año por año.

## Advertencias y límites

Se registraron **425 advertencias** de deprecación relacionadas con el argumento `penalty` en scikit-learn **1.9.1**, incluidas advertencias de combinación con `l1_ratio`; no se registraron advertencias de convergencia. Están completas en [warnings.json](../reports/experiments/hyperparameter_tuning/warnings.json). La API de penalización podría requerir adaptación en versiones futuras, pero no se cambió durante esta ejecución. El fold externo 2019 dispone de solo dos años internos de validación, lo que aumenta la inestabilidad. Explorar 20 configuraciones puede ajustar ruido incluso con anidamiento. Estos son resultados **pretest**, nunca una comparación sobre el test histórico ya abierto.

## Reproducción e integridad

Desde la raíz del proyecto con `.venv` instalado:

```powershell
.venv\Scripts\python.exe scripts/training/experimentar_hiperparametros.py
```

El [notebook 09](../notebooks/09_optimizacion_hiperparametros.ipynb) ejecuta ese mismo script y muestra tablas, esquema de folds y gráficos reales. Las salidas están separadas en `reports/experiments/hyperparameter_tuning/`; [manifest.json](../reports/experiments/hyperparameter_tuning/manifest.json) registra sus hashes. `summary.json` conserva además hashes del diseño y del script, versiones de Python, NumPy, pandas y scikit-learn. Antes y después se verificaron: CSV `3d3e8a0a…15a950eab`, configuración `e9ef6757…6506c5b5a39c7`, modelo oficial `9ef78ae3…14b7e086f`. El script no llama a ningún evaluador de test ni sobrescribe `models/logistica_imata_v1.joblib`.

## Decisión

La mejora media BA de **0,000067** es menor que el mínimo predefinido **0,01** y solo dos años mejoran. El Brier cambia muy poco. **Conservar el modelo oficial** y este experimento como demostración rigurosa de la fase 8. No integrar una configuración optimizada a FastAPI ni afirmar que mejora el test final. Una evaluación externa nueva requeriría primero datos horarios recientes compatibles y un protocolo independiente.
