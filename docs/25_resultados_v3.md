# Resultados del piloto Imata Multimodelo V3

**Rama:** `experiment/imata-multimodel-v3`. **Protocolo previo:** [24_protocolo_v3.md](24_protocolo_v3.md) y `configs/multimodel_v3.json`. **Alcance:** solo 2 715 pares pretest de Imata, con cuatro folds crecientes por año de emisión 2019–2022. Ningún objetivo de 2023 o posterior intervino. No se abrió el test histórico ni se exportó un modelo V3.

## Reproducción y comparabilidad

`python -m scripts.experiments.run_multimodel_v3` filtra el CSV con `load_pretest()` antes de la agregación; exige fecha objetivo anterior a 2023 y compara las líneas base con los CSV V2 por fold dentro de `1e-10`. La logística oficial y Ridge V2 **coincidieron exactamente** en BA y MAE por fold, respectivamente. Los candidatos comparten 331, 360, 356 y 364 ejemplos de validación; todos los imputadores y escaladores se ajustan dentro de cada fold. La fuente local conserva SHA-256 `3d3e8a0a75e070d0b8111faf921be17140c3a0f9db2b4c25d72d99a15a950eab`. El [manifiesto](../reports/experiments/multimodel_v3/manifest.json) identifica script, configuración, fuente y resultados. Una segunda corrida reprodujo exactamente las **24 filas de clasificación y 16 de regresión**, excluyendo columnas de tiempo, que dependen de la máquina.

La primera ejecución del script se detuvo por una discrepancia en la definición del año del fold (objetivo frente a emisión) antes de aceptar métricas. Se corrigió para igualar el código oficial; esta corrección metodológica está registrada en el protocolo. Ningún resultado de la ejecución detenida se usa aquí.

## Clasificación

Promedios **no ponderados** de los cuatro folds; ↑ mayor es mejor, ↓ menor es mejor.

| Método | BA ↑ | Recall helada ↑ | Especificidad ↑ | Accuracy ↑ | Brier ↓ | Decisión |
|---|---:|---:|---:|---:|---:|---|
| Logística oficial reproducida | 0,847681 | 0,922005 | 0,773357 | 0,892615 | 0,074005 | Referencia V2 |
| Logística balanceada, 12 X | **0,886614** | 0,814009 | **0,959219** | 0,843145 | 0,107538 | Rechazada por recall y Brier |
| Logística física, 15 X | 0,845843 | 0,922005 | 0,769680 | 0,891860 | 0,073972 | Sin mejora de BA |
| HistGradientBoosting, 12 X | 0,807727 | 0,926580 | 0,688874 | 0,878376 | 0,085580 | Inferior a oficial |
| Persistencia | 0,788100 | 0,916104 | 0,660095 | 0,864959 | 0,135041 | Baseline |
| Climatología mensual | 0,708256 | 0,924849 | 0,491663 | 0,837484 | 0,104201 | Baseline probabilístico |

La logística balanceada mejora BA **+0,038933** y gana 4/4 folds, pero el recall de helada cae **−0,107996** y Brier empeora **+0,033533**: ambos exceden los máximos prefijados (−0,02 y +0,005). En los cuatro folds combinados pasa de **87 a 208 falsos negativos** de helada, mientras reduce falsos positivos de 64 a 12. Ese intercambio puede tener otra utilidad si se prioriza identificar días sin helada, pero **no satisface el objetivo ni el criterio de éxito de este proyecto**. No se modificó el umbral 0,5 para mejorar su apariencia.

BA por fold de logística oficial: **0,8348; 0,8497; 0,8535; 0,8527**. Logística balanceada: **0,8617; 0,8852; 0,8906; 0,9090**. La logística física pierde frente a la oficial en BA de 2019 y empata en los otros tres; el boosting pierde en los cuatro. Los detalles completos, F1 de ambas clases, tiempos y matrices de confusión están en [classification_by_fold.csv](../reports/experiments/multimodel_v3/classification_by_fold.csv).

![Clasificación por fold y Brier](../reports/experiments/multimodel_v3/figures/clasificacion_folds.png)

## Regresión de temperatura mínima

| Método | MAE °C ↓ | RMSE °C ↓ | R² ↑ | Sesgo pred.−obs. °C | MAE bajo 0 °C | MAE cerca de ±2 °C | Decisión |
|---|---:|---:|---:|---:|---:|---:|---|
| Ridge V2 reproducida | 1,296409 | **1,652905** | **0,863584** | +0,245052 | 1,378704 | **1,088761** | Referencia V2 |
| Huber, 21 X | **1,291671** | 1,657013 | 0,862476 | +0,223381 | **1,376498** | 1,091121 | Mejora insuficiente |
| Persistencia | 1,540114 | 2,014462 | 0,796183 | +0,007135 | 1,637861 | 1,323243 | Baseline |
| Climatología mensual | 2,161841 | 2,771579 | 0,624004 | +0,311653 | 2,243773 | 1,735046 | Baseline |

Huber reduce el MAE medio solo **0,004738 °C**, muy por debajo del mínimo prefijado de 0,10 °C, y gana **2/4 folds** en vez de 3/4. No hay base para sustituir Ridge V2. La tabla por fold y los conteos de casos cercanos a cero están en [regression_by_fold.csv](../reports/experiments/multimodel_v3/regression_by_fold.csv).

![Intercambio de clases y MAE de regresión](../reports/experiments/multimodel_v3/figures/intercambio_y_regresion.png)

## Decisión

**Ningún candidato V3 cumple la regla de mejora prefijada.** Se detiene esta búsqueda acotada y se conservan la regresión logística oficial y Ridge V2 experimental sin reemplazos ni cambios en la aplicación. La BA más alta de la logística balanceada no implica un sistema mejor para detectar heladas: aumentaría los casos de helada omitidos y empeoraría las probabilidades.

La [auditoría de fuente externa](26_fuente_externa_v3.md) no encontró todavía una nueva serie horaria compatible verificada. Por ello no hay evaluación V3 posterior a junio de 2024, ni afirmación de mejora externa. Si SENAMHI entrega un extracto horario nuevo con metadatos, se podrá evaluar por protocolo separado y una sola vez, sin usar el test histórico para selección.
