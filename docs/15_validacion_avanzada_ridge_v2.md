# Fase 2 — validación avanzada de Ridge y propuesta multimodelo

**Rama:** `experiment/imata-multimodel-v2`  
**Periodo evaluado:** 1.411 predicciones fuera de muestra de los folds 2019–2022  
**Estado:** análisis completado; no se usó el test histórico, no se modificó la aplicación.

## 1. Protocolo y criterios de éxito

El protocolo quedó fijado en [configs/ridge_v2.json](../configs/ridge_v2.json) antes de ejecutar. La regresión Ridge extendida usa las mismas 21 características del piloto anterior, semilla 42 y pipelines independientes por fold. El objetivo es la mínima horaria observada en `t+1`.

Para cada fold se reservó el último año disponible del entrenamiento como calibración temporal. Se ajustó Ridge en los años anteriores, se estimó allí el sesgo medio y el cuantil empírico de residuos absolutos al 90 %, y luego se reajustó Ridge con todo el tramo de entrenamiento. La evaluación se hizo en el año siguiente. El test 2023–2024 no se cargó.

Se consideró favorable que la salida cruda o corregida superara persistencia en al menos tres folds, con mejora media mínima de 0,1 °C en MAE, cobertura de intervalos reportada y reconstrucción XAI con error menor que `1e-10` °C. Estos criterios no convierten una cobertura empírica en garantía estadística ante dependencia temporal.

## 2. Residuos y sesgo

El sesgo se define como `predicción − observación`. Ridge sin corregir conserva la MAE media 1,2964 °C y sesgo medio +0,2451 °C del piloto. El sesgo es positivo en 2019 (+0,3451), 2020 (+0,2375) y 2022 (+0,4299), y ligeramente negativo en 2021 (−0,0322). La sobreestimación no es constante: el fold 2022 concentra el mayor sesgo cálido.

La corrección temporal usa solo el error medio del año anterior dentro de cada fold. Reduce el sesgo medio a **+0,0586 °C** y la MAE media a **1,2904 °C**. Mejora 2019 y 2020, cambia muy poco 2021 y empeora ligeramente 2022. Por su ganancia pequeña y variabilidad temporal, es una corrección descriptivamente justificable para investigar, pero no debe incorporarse a la aplicación sin una nueva validación y una fuente externa.

Los resultados completos están en [ridge_residuals_by_year.csv](../reports/experiments/multimodel_v2/ridge_residuals_by_year.csv), [ridge_residuals_by_month.csv](../reports/experiments/multimodel_v2/ridge_residuals_by_month.csv) y [ridge_residuals_by_range.csv](../reports/experiments/multimodel_v2/ridge_residuals_by_range.csv).

Por mes objetivo, el mejor comportamiento aparece en enero–abril (MAE aproximada 0,93–1,05 °C). El error aumenta en junio–julio y septiembre–diciembre; junio presenta el sesgo cálido más marcado (+0,762 °C). Por rango de temperatura, el modelo sobreestima los extremos bajo −5 °C (+0,820 °C de sesgo) y subestima los valores entre 0 y 2 °C (−0,443 °C); para valores mayores de 2 °C también subestima (−1,189 °C). Esto muestra regresión hacia la media y limita la interpretación de extremos.

Las figuras [ridge_residual_distribution.png](../reports/experiments/multimodel_v2/figures/ridge_residual_distribution.png), [ridge_monthly_errors.png](../reports/experiments/multimodel_v2/figures/ridge_monthly_errors.png), [ridge_bias_by_fold.png](../reports/experiments/multimodel_v2/figures/ridge_bias_by_fold.png) y [ridge_observed_predicted.png](../reports/experiments/multimodel_v2/figures/ridge_observed_predicted.png) muestran la distribución, estacionalidad y contracción de extremos.

## 3. Intervalos de predicción

Se aplicó un intervalo split-conformal empírico temporal: Ridge se ajustó en años anteriores, el año inmediatamente anterior aportó residuos absolutos de calibración y el intervalo se construyó como `predicción ± q90`. La amplitud no cambia con la corrección del sesgo.

| Fold | Cobertura sin corregir | Cobertura corregida | Amplitud media °C | `q90` °C |
|---|---:|---:|---:|---:|
| 2019 | 0,8731 | 0,8792 | 5,4319 | 2,7160 |
| 2020 | 0,9500 | 0,9389 | 5,9951 | 2,9975 |
| 2021 | 0,8961 | 0,9017 | 5,1665 | 2,5832 |
| 2022 | 0,8626 | 0,8599 | 5,2357 | 2,6178 |
| **Media** | **0,8955** | **0,8949** | **5,4573** | — |

La cobertura media se aproxima al 90 %, pero varía entre años y la amplitud es considerable frente a la escala de la temperatura. La dependencia temporal, el cambio de distribución y la calibración basada en un solo año impiden afirmar cobertura nominal garantizada. La tabla por fecha está en [ridge_intervals_by_date.csv](../reports/experiments/multimodel_v2/ridge_intervals_by_date.csv), el resumen en [ridge_interval_summary.csv](../reports/experiments/multimodel_v2/ridge_interval_summary.csv) y la figura en [ridge_interval_coverage.png](../reports/experiments/multimodel_v2/figures/ridge_interval_coverage.png).

## 4. Explicabilidad de Ridge

El pipeline es imputación por mediana, estandarización y Ridge. Para cada fecha se reconstruyó:

`ŷ = intercepto + Σ [coeficiente_estandarizado × (x_imputada − media) / escala]`.

También se calculó la contribución equivalente en unidades de °C: `coeficiente_estandarizado / escala × (x_imputada − media)`. En 1.411 predicciones la diferencia absoluta máxima entre reconstrucción y salida del pipeline fue **3,55×10⁻¹⁵ °C**, y la media fue **5,97×10⁻¹⁶ °C**. Esto verifica la aritmética del XAI local.

Los coeficientes indican influencia predictiva dentro del modelo y del conjunto de características. No son efectos causales meteorológicos ni permiten afirmar que modificar una variable provoque un cambio real. Los archivos son [ridge_xai_reconstruction.csv](../reports/experiments/multimodel_v2/ridge_xai_reconstruction.csv) y [ridge_xai_summary.json](../reports/experiments/multimodel_v2/ridge_xai_summary.json). La futura interfaz debe mostrar contribuciones en °C y conservar esta limitación.

## 5. Coherencia multimodelo

Se comparó la logística oficial (`p_helada ≥ 0,5`) con la regla descriptiva `ŷ_min ≤ 0 °C`:

| Caso | Cantidad | Errores logística | Errores Ridge al umbral |
|---|---:|---:|---:|
| Ambos indican helada | 1.089 | 56 | 56 |
| Ambos indican no helada | 291 | 78 | 78 |
| Logística helada / Ridge no | 15 | 8 | 7 |
| Logística no / Ridge helada | 16 | 9 | 7 |

La suma de discrepancias es pequeña (31/1.411), pero no debe ocultarse. En los casos discordantes, el usuario debe ver ambas salidas, la temperatura estimada, el intervalo y la probabilidad, junto con una explicación neutral: “los modelos difieren porque responden a objetivos distintos”. No debe transformarse una discrepancia en una alerta ni forzarse la concordancia mediante reglas posteriores.

Los casos por fecha están en [ridge_coherence_cases.csv](../reports/experiments/multimodel_v2/ridge_coherence_cases.csv) y el resumen en [ridge_coherence_summary.csv](../reports/experiments/multimodel_v2/ridge_coherence_summary.csv).

## 6. Validación externa posterior a junio de 2024

La ficha oficial de [Variables Meteorológicas GBON/RBON de SENAMHI](https://www.datosabiertos.gob.pe/dataset/variables-meteorologicas-de-las-estaciones-autom%C3%A1ticas-de-intercambio-internacional-0) describe variables horarias de estaciones automáticas, pero el recurso auditado conserva metadatos con timestamp de julio de 2024. El historial público muestra una revisión en agosto de 2025, sin exponer en la página consultada un archivo verificable que demuestre filas IMATA posteriores a junio de 2024. El [portal oficial de descarga de SENAMHI](https://www.senamhi.gob.pe/?p=descarga-datos-hidrometeorologicos) y el [portal de estaciones](https://www.senamhi.gob.pe/servicios/?p=estaciones) sí ofrecen canales públicos de consulta/descarga, pero requieren verificar una extracción concreta, sus fechas, esquema, control de calidad y hash antes de usarla.

También se identificó el dataset horario público del [IGP-LAMAR](https://www.datosabiertos.gob.pe/dataset/estaci%C3%B3n-meteorol%C3%B3gica-autom%C3%A1tica-para-variables-atmosf%C3%A9ricas-de-lamar-jun%C3%ADn-per%C3%BA-instituto), con cobertura publicada 2018–2025. Es una estación de Huancayo, no IMATA; por tanto, no constituye validación externa de este modelo de estación única. No se descargó ni se mezcló con el proyecto.

**Protocolo pendiente para una fuente externa:** obtener una descarga oficial que contenga IMATA después de 2024-06-30; verificar estación, coordenadas, frecuencia, zona horaria, columnas, nulos, duplicados, continuidad, licencia y hash; congelar el archivo y el periodo; evaluar Ridge y logística sin modificar parámetros; reportar MAE/RMSE/Brier y cobertura por año. Hasta cumplir esto, no hay validación externa independiente disponible.

## 7. Decisión y propuesta experimental

La segunda fase mantiene una conclusión favorable pero limitada para Ridge: la mejora pretest es consistente, la corrección de sesgo es pequeña, los intervalos tienen cobertura empírica cercana al objetivo y la reconstrucción XAI es exacta. **Esto justifica una propuesta de arquitectura multimodelo experimental, no una integración definitiva.**

La arquitectura experimental implementada mantiene dos salidas independientes: la logística oficial para probabilidad/clase de helada y Ridge para temperatura mínima e intervalo empírico. La vista V2 presenta ambas, indica sus objetivos y muestra discrepancias; no sustituye la API V1 ni convierte el sistema en alerta operativa. La integración definitiva sigue condicionada a una fuente externa compatible y a una revisión de intervalos.

Los modelos de duración e intensidad siguen postergados. El test histórico no se reabrió ni intervino en ninguna decisión.
