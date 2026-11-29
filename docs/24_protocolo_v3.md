# Protocolo congelado de investigación Imata Multimodelo V3

**Rama:** `experiment/imata-multimodel-v3`. **Congelado:** 29-11-2026, antes de acceder a nuevas etiquetas o entrenar candidatos V3. Configuración ejecutable: `configs/multimodel_v3.json`.

## Objetivo y preservación

V3 investiga si una modificación pequeña y físicamente motivada mejora la clasificación de helada o la estimación de temperatura mínima. Los pipelines oficiales, sus hashes, el frontend, el backend y el test histórico 2023-01-01–2024-06-30 quedan intactos. No se reemplaza V2 sobre la base de validación pretest. Cualquier nueva fuente se separa de los artefactos actuales.

## Fuente, unidad y temporalidad

El experimento carga exclusivamente `load_pretest()`: filtra `FECHA < 20230101` **antes** de crear características o etiquetas. Un ejemplo es la fecha de emisión `t` con ≥20 temperaturas horarias válidas tanto en `t` como en `t+1`; la etiqueta de clasificación es mínima horaria observada en `t+1` ≤0 °C. El objetivo de regresión es la misma mínima en °C. Las X solo usan observaciones hasta `t`. Se excluyen fechas no consecutivas y se mantiene la lógica y el umbral congelados.

Los cuatro folds son entrenamientos crecientes con **años de emisión `t`** de validación 2019, 2020, 2021 y 2022, tal como `src/heladas_imata/evaluation.py` y el piloto V2; cada entrenamiento termina antes del primer día emitido del año validado. El objetivo del último día de entrenamiento puede caer el primer día del año siguiente y ya está observado al cierre de la primera emisión de validación. Imputador y escalador se ajustan dentro de cada entrenamiento. Se reportan exactamente los mismos ejemplos para todos los candidatos y baselines. No se optimizan hiperparámetros ni umbral con estos cuatro años: las configuraciones están prefijadas y son una búsqueda acotada de hipótesis.

**Corrección de implementación antes de aceptar resultados:** el primer script V3 separó por año de objetivo; su aserción de reproducción de la línea base oficial falló en 2019 y no se publicaron métricas. Se corrigió a año de emisión para cumplir el protocolo histórico y poder comparar los mismos 331, 360, 356 y 364 ejemplos por fold. No se consultó el test para esta corrección.

## Hipótesis prefijadas

1. **Clasificación oficial reproducida:** referencia de 12 características y logística; debe coincidir con la validación anterior dentro de tolerancia numérica.
2. **Logística balanceada (12):** prueba si ponderar clases mejora especificidad sin sacrificar demasiado recall ni Brier. Se reconoce que el umbral 0,5 puede quedar mal calibrado; no se ajustará después.
3. **Logística física (15):** añade amplitud térmica de `t`, cambio de mínima `t − (t−1)` e interacción temperatura mínima por humedad media de `t`. La hipótesis es capturar variabilidad y un efecto conjunto sin añadir las nueve variables V2. No se atribuye causalidad.
4. **HistGradientBoosting (12):** prueba no linealidad con las 12 entradas oficiales y parámetros fijos ya usados en el piloto V2; no introduce nuevas dependencias.
5. **Ridge V2 reproducida (21) y Huber (21):** compara la sensibilidad de una regresión robusta a extremos con Ridge sobre las mismas X, sin cambiar la etiqueta.

Los baselines son persistencia (clase y mínima de `t`) y climatología mensual estimada solo con cada entrenamiento. La métrica primaria de clasificación es balanced accuracy media por fold; también se registran recall de helada, especificidad, accuracy, F1 de ambas clases, Brier y matrices de confusión. Para regresión: MAE, RMSE, R², sesgo, MAE cuando la mínima observada es bajo cero y MAE cerca de ±2 °C.

## Regla de decisión fijada antes de ver resultados

Clasificación: ganancia de balanced accuracy media **≥0,01**, mejora en **≥3/4 folds**, incremento de Brier **≤0,005**, y caídas medias de recall y especificidad **≤0,02** respecto de la logística oficial. Regresión: reducción media de MAE **≥0,10 °C**, mejora en **≥3/4 folds**, incremento de MAE cerca de cero **≤0,10 °C** e incremento del sesgo absoluto **≤0,10 °C** frente a Ridge V2. Si no se cumplen, detener esa línea. No se elegirá por accuracy aislada ni por una sola temporada.

## Serie externa nueva

Una eventual serie con objetivos desde **2024-07-01** será un test nuevo y separado. Antes de usar etiquetas, comprobar institución, versión, licencia, identidad de IMATA, fecha/hora, zona horaria, unidades y compatibilidad de TEMP, HR y PP, duplicados, nulos, continuidad y ≥20 lecturas de temperatura en ambos días. Registrar descarga y SHA-256. No usar esas etiquetas para elegir entre candidatos ni recalibrar umbrales. Si solo existen mínimos diarios, boletines o series simuladas, no construir falsamente la misma etiqueta. La validación externa requiere también comparar con persistencia y con el modelo V2 ya congelado.

La latencia de publicación y el día civil del producto SENAMHI permanecen por verificar; aun si V3 mejora, no se afirmará capacidad de alerta operativa.
