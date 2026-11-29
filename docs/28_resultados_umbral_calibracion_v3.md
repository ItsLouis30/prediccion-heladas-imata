# Piloto V3: umbral temporal y calibración Platt

**Rama:** `experiment/imata-multimodel-v3`. **Protocolo previo:** [27_protocolo_umbral_calibracion_v3.md](27_protocolo_umbral_calibracion_v3.md) y `configs/multimodel_v3_calibracion.json`. **Alcance:** 2 715 pares pretest 2015–2022; evaluación anidada en 2019–2022. El test histórico 2023–junio 2024, cualquier etiqueta externa y los artefactos oficiales permanecieron intactos. No se exportó ni integró un modelo nuevo.

## Reproducibilidad y separación

Ejecutar `python -m scripts.experiments.run_calibracion_v3` y luego `python -m scripts.experiments.plot_calibracion_v3` desde la raíz con `PYTHONPATH=src;.`. `load_pretest()` filtra `FECHA>=20230101` antes de preparar X e y; una aserción exige objetivo anterior a 2023. El modelo oficial se reproduce en los cuatro folds: BA, recall, especificidad, Brier y matrices coinciden con `reports/metrics/validacion_por_fold.csv` dentro de `1e-10`. El script registra 1 411 predicciones externas pretest, las decisiones de umbral y las 20 evaluaciones de calibración de candidatos. [Manifiesto](../reports/experiments/multimodel_v3_calibracion/manifest.json) con hashes de configuración, script, fuente y resultados. Una segunda corrida produjo las mismas 12 filas de métricas, cuatro decisiones, 20 candidatos de umbral y 1 411 predicciones, excluyendo tiempos de ajuste.

Para cada fold `Y`, el ajuste interno usa años de emisión `<Y−1`; el año `Y−1` selecciona umbral o ajusta Platt; `Y` solo evalúa. El candidato de umbral reajusta la logística con todos los años `<Y` y aplica el umbral elegido internamente. Platt conserva el modelo interno sin ese reajuste para mantener compatible la distribución de probabilidades entre calibración y evaluación; por ello usa un año menos de entrenamiento que la referencia oficial. Esta diferencia forma parte de la comparación y limita la interpretación de Platt.

## Umbral temporal

| Año de emisión validado | Año de calibración | Umbral elegido | BA oficial | BA umbral | Recall oficial | Recall umbral | Especificidad oficial | Especificidad umbral |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 2019 | 2018 | 0,60 | 0,834824 | **0,874888** | 0,904943 | 0,882129 | 0,764706 | **0,867647** |
| 2020 | 2019 | 0,55 | 0,849728 | **0,854057** | 0,908759 | 0,894161 | 0,790698 | **0,813953** |
| 2021 | 2020 | 0,55 | 0,853458 | **0,868925** | 0,930796 | 0,916955 | 0,776119 | **0,820896** |
| 2022 | 2021 | 0,55 | 0,852713 | **0,869878** | 0,943522 | 0,930233 | 0,761905 | **0,809524** |
| **Media de cuatro folds** | — | — | **0,847681** | **0,866937** | **0,922005** | 0,905869 | 0,773357 | **0,828005** |

La ganancia media de BA es **+0,019256** y aparece en **4/4** años. La pérdida media de recall es **0,016136** y la peor pérdida anual **0,022814**, dentro de los límites previos de 0,02 y 0,05. La especificidad aumenta **0,054648**. Las probabilidades son las mismas que las oficiales: Brier medio **0,074005** en ambos. Por tanto, el método **cumple la regla de éxito pretest prefijada**.

No hay mejora gratuita: en los cuatro folds combinados la matriz pasa de **TN=220, FP=64, FN=87, TP=1040** a **TN=235, FP=49, FN=105, TP=1022**. Es decir, **15 falsos positivos menos y 18 heladas omitidas más**. La accuracy media baja de **0,892615 a 0,890593** y F1 de helada de **0,931700 a 0,929317**; F1 de no helada sube de **0,743805 a 0,753143**. Es una elección de compromiso entre clases, no una mejora uniforme.

![Balanced accuracy y recall por fold](../reports/experiments/multimodel_v3_calibracion/figures/balanced_accuracy_recall.png)

## Calibración Platt

| Método | Brier medio ↓ | BA media ↑ | Recall helada ↑ | Especificidad ↑ | Accuracy ↑ |
|---|---:|---:|---:|---:|---:|
| Oficial, umbral 0,5 | **0,074005** | **0,847681** | 0,922005 | **0,773357** | 0,892615 |
| Platt temporal, umbral 0,5 | 0,074209 | 0,845320 | **0,926669** | 0,763972 | **0,893883** |

Platt empeora Brier **+0,000205** en media y solo lo mejora en **2/4** años; no alcanza la reducción prefijada de 0,005 ni 3/4 victorias. Su MAE no aplica porque es un problema de clasificación. La curva de calibración por deciles es descriptiva y combina los cuatro años; no convierte el resultado en validación independiente. **Rechazar Platt** para esta versión.

![Brier y frecuencia observada por decil pretest](../reports/experiments/multimodel_v3_calibracion/figures/brier_calibracion.png)

## Decisión científica

El **procedimiento de selección temporal de umbral es prometedor en validación pretest**, pero sigue siendo experimental. Los años 2019–2022 ya se han utilizado en varias investigaciones del proyecto; diseñar este piloto después de ver otros resultados aumenta el riesgo de ajustar decisiones al historial, incluso con anidamiento interno. El test final 2023–2024 fue abierto para V1 y **no puede convertirse en un nuevo test independiente de V3**. Tampoco se verificó una serie horaria compatible desde julio de 2024 ([auditoría externa](26_fuente_externa_v3.md)). No se debe afirmar que el test final oficial subiría a 0,866937 o que el umbral 0,55 mejorará futuras heladas.

**Acción:** conservar el umbral oficial 0,5, los pipelines V2 y el backend/frontend. No integrar el candidato ahora. Si se obtiene una serie nueva compatible y un protocolo de evaluación independiente, evaluar una sola vez el procedimiento completo de selección temporal frente a V2, reportando BA, recall, especificidad, Brier y el aumento de falsos negativos. La calibración Platt queda descartada según su propia regla.
