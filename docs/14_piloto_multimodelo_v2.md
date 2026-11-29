# Piloto multimodelo v2 — clasificación y temperatura mínima

**Rama:** `experiment/imata-multimodel-v2`  
**Periodo:** únicamente pares pretest con objetivo 2019–2022  
**Estado:** piloto completado; no se abrió ni consultó nuevamente el test histórico; no hay integración con backend/frontend.

## 1. Verificaciones de mantenimiento separadas

La prueba aislada `frontend/src/features/prediction/PredictionPage.test.tsx` pasó 5/5. El timeout observado en la ejecución anterior no se reprodujo en aislamiento y no se modificó el frontend.

La prueba HTTP `backend.tests.test_api.ApiTests.test_cors_preflight_and_input_boundaries` y la suite HTTP completa quedaron bloqueadas al entrar al primer caso de `TestClient`, incluso con `.venv`. No se produjo una aserción fallida ni una respuesta HTTP; el proceso fue detenido por tiempo excesivo. Esto queda como incidencia de mantenimiento del entorno de pruebas, independiente de los pilotos. No se modificó FastAPI para resolverla.

Las nueve pruebas científicas Python pasan con `.venv\Scripts\python.exe`. El intérprete global no encuentra el paquete local `heladas_imata`, por lo que no debe usarse para verificar este repositorio.

## 2. Protocolo congelado

La configuración ejecutada está en [configs/multimodel_v2.json](../configs/multimodel_v2.json) y el script reproducible en [scripts/experiments/run_multimodel_pilot.py](../scripts/experiments/run_multimodel_pilot.py). Se utilizaron semilla 42, los cuatro folds crecientes 2019–2022 y el mismo conjunto pretest de 2.715 pares. Cada fold entrenó solo con años anteriores; imputación y escalado fueron ajustados dentro del pipeline del fold.

La evaluación de clasificación usó umbral 0,5, balanced accuracy primaria, accuracy, recall, especificidad, F1 por clase y Brier. La condición de mejora exigía BA media al menos 0,01 mayor, mejora en tres de cuatro años, ninguna caída anual mayor que 0,02 y aumento medio de Brier no mayor que 0,005.

La regresión predijo la mínima horaria observada en `t+1`. Se fijaron como criterios de éxito, antes de ejecutar: superar persistencia en MAE al menos tres de cuatro folds, ganar al menos 0,1 °C en MAE y RMSE medios y no empeorar la MAE bajo cero en más de 0,2 °C. Se reportaron también R², sesgo `predicción − observación`, MAE para objetivos bajo cero y MAE para objetivos dentro de ±2 °C.

## 3. Características nuevas

Además de las 12 X oficiales, se evaluaron nueve características calculadas hasta `t`: cambios de temperatura mínima respecto a uno y dos días, desviación estándar móvil de mínima de tres días, rango térmico del día, desviación estándar móvil de humedad de tres días, lluvia acumulada de tres y siete días y desviaciones estándar horarias de temperatura y humedad del día. No se usó la mínima, humedad o lluvia del objetivo. La fecha se limitó a la disponibilidad pretest y `aggregate_daily` mantuvo el requisito de continuidad y 20 TEMP válidas.

## 4. Experimento A — clasificación

Resultados medios no ponderados por los cuatro años:

| Modelo | Accuracy | BA | Recall | Especificidad | Brier |
|---|---:|---:|---:|---:|---:|
| Persistencia | 0,864959 | 0,788100 | 0,916104 | 0,660095 | 0,135041 |
| Logística oficial, 12 X | **0,892615** | **0,847681** | 0,922005 | **0,773357** | **0,074005** |
| Logística extendida, 21 X | 0,888607 | 0,839823 | 0,919606 | 0,760040 | 0,075121 |
| Random Forest extendido | 0,881985 | 0,809489 | 0,930686 | 0,688293 | 0,077987 |
| HistGradientBoosting | 0,881436 | 0,812869 | 0,925920 | 0,699819 | 0,084795 |
| SVC RBF | 0,876849 | 0,776892 | **0,942161** | 0,611623 | 0,084308 |
| Climatología mensual | 0,837484 | 0,708256 | 0,924849 | 0,491663 | 0,104201 |

La logística oficial fue reproducida en los cuatro folds. Ningún candidato cumple la regla de mejora: la logística extendida cae 0,007858 BA y 0,001116 Brier, Random Forest y HistGradientBoosting pierden más BA, y SVC sacrifica especificidad. SVC produjo advertencias de deprecación de `probability=True` en scikit-learn 1.9.1; no se optimizó ni se integró.

Los valores por fold están en [classification_by_fold.csv](../reports/experiments/multimodel_v2/classification_by_fold.csv), el resumen en [classification_summary.csv](../reports/experiments/multimodel_v2/classification_summary.csv) y la figura en [classification_balanced_accuracy.png](../reports/experiments/multimodel_v2/figures/classification_balanced_accuracy.png). **Decisión A: detener la búsqueda de mejora del clasificador en este piloto y conservar la logística oficial.**

## 5. Experimento B — regresión de temperatura mínima

Resultados medios:

| Modelo | MAE °C | RMSE °C | R² | Sesgo °C | MAE bajo 0 °C | MAE ±2 °C |
|---|---:|---:|---:|---:|---:|---:|
| Persistencia | 1,5401 | 2,0145 | 0,7962 | 0,0071 | 1,6379 | 1,3232 |
| Climatología mensual | 2,1618 | 2,7716 | 0,6240 | 0,3117 | 2,2438 | 1,7350 |
| Ridge extendida | **1,2964** | **1,6529** | **0,8636** | 0,2451 | **1,3787** | **1,0888** |
| Random Forest extendido | 1,3518 | 1,7483 | 0,8478 | 0,1684 | 1,4053 | 1,0743 |
| HistGradientBoosting | 1,3633 | 1,7527 | 0,8466 | 0,1667 | 1,4295 | 1,0972 |

Ridge extendida supera persistencia en MAE y RMSE en los cuatro folds, cumple los criterios definidos y mantiene una mejora de 0,2592 °C en MAE para objetivos bajo cero. Su sesgo positivo medio de 0,2451 °C indica una tendencia a estimar temperaturas algo más cálidas; por tanto, la mejora no equivale a una medición exacta ni garantiza detectar todos los extremos.

Los resultados por año están en [regression_by_fold.csv](../reports/experiments/multimodel_v2/regression_by_fold.csv) y el resumen en [regression_summary.csv](../reports/experiments/multimodel_v2/regression_summary.csv). La figura [regression_mae.png](../reports/experiments/multimodel_v2/figures/regression_mae.png) muestra estabilidad entre folds.

## 6. Coherencia entre modelos

Se comparó la clasificación oficial (`p ≥ 0,5`) con la regla descriptiva `temperatura mínima estimada ≤ 0 °C`. El acuerdo medio por fold fue aproximadamente 97,8 % para Ridge, 94,3 % para Random Forest y 93,9 % para HistGradientBoosting. Estos acuerdos no demuestran calibración conjunta ni causalidad: una probabilidad de helada y una temperatura continua son salidas distintas, y la regla de 0 °C aplicada a una estimación no sustituye a la etiqueta horaria.

La tabla está en [coherence_by_fold.csv](../reports/experiments/multimodel_v2/coherence_by_fold.csv) y la figura en [regression_classification_coherence.png](../reports/experiments/multimodel_v2/figures/regression_classification_coherence.png). Falta todavía analizar intervalos de predicción y cobertura; no se inventaron intervalos en este primer piloto.

## 7. Conclusiones científicas

**Clasificación:** no hay evidencia para sustituir la logística oficial. Añadir nueve variables y probar cuatro familias adicionales redujo la BA o la especificidad media. Se conserva la logística con sus 12 X, sus probabilidades y su XAI.

**Regresión:** sí hay evidencia pretest favorable para investigar Ridge extendida como segundo componente. La mejora frente a persistencia es consistente en los cuatro folds, pero requiere una fase posterior de intervalos de predicción, análisis de extremos y validación externa independiente antes de considerarla un producto final.

**Multimodelo:** la arquitectura es técnicamente viable como investigación separada: clasificación para ocurrencia y regresión para temperatura mínima. Todavía no es razonable integrar ambos modelos al backend porque la regresión no tiene intervalos, no se ha evaluado con datos posteriores independientes y la prueba HTTP del backend tiene una incidencia de mantenimiento pendiente.

Los modelos de duración e intensidad quedan postergados, tal como se autorizó. El test histórico no se consultó para ninguna decisión.
