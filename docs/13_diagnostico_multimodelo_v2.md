# Diagnóstico inicial — investigación multimodelo Imata v2

**Rama:** `experiment/imata-multimodel-v2`  
**Estado:** diagnóstico inicial completado; no se han entrenado modelos nuevos ni se ha modificado el modelo oficial.  
**Fecha de revisión:** 2026-11-28

## 1. Protección y alcance

La rama experimental ya existía y estaba activa al iniciar esta fase. Su `HEAD` coincide con la versión que contiene el frontend integrado. El árbol de trabajo estaba limpio y no se modificó `main`, el modelo oficial, el backend ni el frontend funcional. El test histórico 2023-01-01–2024-06-30 ya fue abierto una vez; cualquier experimento nuevo utilizará exclusivamente datos pretest o una fuente externa posterior independiente.

Los artefactos oficiales que no deben sobrescribirse son `models/logistica_imata_v1.joblib`, `models/logistica_imata_v1.json`, `reports/metrics/test_final.csv`, `reports/metrics/test_predicciones.csv` y `reports/metrics/test_apertura.json`. Los nuevos resultados deberán quedar bajo `reports/experiments/` con una configuración, semilla y manifiesto propios.

## 2. Fuente y calidad observada

La fuente local auditada es `data/raw/senamhi_estaciones.csv`, estación IMATA, con lecturas horarias del 2015-01-01 al 2022-12-31 para el diagnóstico pretest.

| Elemento | Resultado comprobado |
|---|---:|
| Lecturas horarias | 70.128 |
| Fechas cubiertas | 2015-01-01 a 2022-12-31 |
| Nulos TEMP / HR / PP | 4.011 / 4.178 / 4.030 |
| Duplicados por fecha-hora | 0 |
| Días calendario en la agregación | 2.922 |
| Días con al menos 20 TEMP válidas | 2.744 |
| Días con 24 TEMP válidas | 2.571 |
| Pares supervisados pretest | 2.715 |
| Heladas `y=1` / no heladas `y=0` | 2.220 / 495 |

La calidad de `TEMP` es crítica porque define la etiqueta y las variables térmicas. Los días incompletos no se rellenan para construir la etiqueta: se excluyen si la emisión o el objetivo tienen menos de 20 temperaturas válidas. Las características permitidas sí pueden contener faltantes de rezagos en los bordes o alrededor de interrupciones; el `SimpleImputer(strategy="median")` forma parte de cada pipeline y se ajusta solo con entrenamiento.

## 3. Construcción temporal y riesgo de fuga

La pregunta permanece: con información disponible en la fecha de emisión `t`, estimar si la mínima horaria observada en `t+1` es ≤ 0 °C. La agregación diaria calcula temperatura, humedad y precipitación de `t`; los rezagos usan fechas anteriores; `tmin_mean3` termina en `t`; y `day_sin`/`day_cos` dependen únicamente del calendario. La etiqueta usa exclusivamente `t+1`.

La función `build_examples()` bloquea cualquier objetivo en o después de 2023-01-01. Los folds externos son crecientes: validación 2019, 2020, 2021 y 2022, siempre entrenando con años anteriores. La auditoría unitaria comprueba orden de características, pares consecutivos y que modificar el futuro solo cambie `y`.

Riesgos que deben controlarse en la fase nueva:

- No usar `target_min_c`, `y`, predicciones del test ni tablas derivadas del test para seleccionar variables, modelos, umbrales o hiperparámetros.
- No calcular promedios o escalas con todo el periodo antes de dividir; cada transformación debe vivir dentro del pipeline del fold.
- Mantener el horizonte de un día y verificar que un fold nunca reciba una etiqueta de fecha posterior a su frontera.
- Si se añaden ventanas, tendencias o variabilidad horaria, todas deben cerrarse en `t` y documentar su ventana exacta.
- No llamar “duración” a un conteo de observaciones bajo cero: la duración continua requiere intervalos horarios completos y una definición de continuidad que todavía debe auditarse.

## 4. Línea base oficial

Las métricas se verificaron contra `reports/metrics/test_final.csv` y `reports/metrics/validacion_por_fold.csv`. En el test ya abierto, la logística obtuvo accuracy `(143+338)/545 = 88,26 %`, balanced accuracy 0,878070, recall 0,889474, especificidad 0,866667 y Brier 0,085563. Estas cifras describen la evaluación oficial y no podrán utilizarse para tomar decisiones nuevas.

En los cuatro folds pretest, la logística obtuvo:

| Métrica | Media | Desviación estándar entre años |
|---|---:|---:|
| Balanced accuracy | 0,847681 | 0,008721 |
| Recall de helada | 0,922005 | 0,018319 |
| Especificidad | 0,773357 | 0,013094 |
| Brier | 0,074005 | 0,010236 |

La persistencia alcanzó BA media 0,788100 y Brier 0,135041. Random Forest alcanzó BA 0,810567, recall 0,933953 y especificidad 0,687181. La optimización de 20 configuraciones de logística ya documentada mejoró la BA externa solo en 0,000067, con dos años mejores, uno peor y uno empatado. Esto es una advertencia contra búsquedas amplias sin una hipótesis física clara.

## 5. Frontend y arquitectura actual

El frontend integrado contiene React + TypeScript + Vite, cliente Fetch tipado, TanStack Query, validación Zod, XAI, Recharts, pruebas Vitest/RTL y Playwright. `npm run typecheck` y `npm run build` terminaron correctamente en esta revisión. La suite frontend tuvo 30/31 pruebas exitosas: una prueba del formulario de laboratorio agotó el timeout de 5 segundos. El fallo debe resolverse como mantenimiento del frontend, sin mezclarlo con la comparación científica.

Las pruebas Python del proyecto pasan **9/9** cuando se ejecutan con `.venv\Scripts\python.exe`. Ejecutarlas con el intérprete global produce `ModuleNotFoundError` porque el paquete local no está instalado en ese intérprete; no es evidencia de un fallo del pipeline científico. Las pruebas HTTP del backend quedaron ejecutándose sin completar durante esta revisión y deben repetirse de forma aislada antes de declarar el backend verificado en esta rama.

## 6. Hipótesis experimentales permitidas

Antes de entrenar se debe congelar una configuración experimental independiente. Las hipótesis razonables son:

1. Tendencias térmicas y variabilidad calculadas con ventanas cerradas en `t` podrían aportar información adicional a la logística.
2. Modelos no lineales podrían mejorar la especificidad, pero el desbalance y la dependencia temporal exigen compararlos contra persistencia y logística, no solo contra accuracy.
3. Un regresor de `target_min_c` puede ser útil si se valida con MAE, RMSE, R² y sesgo frente a persistencia/climatología, sin convertir automáticamente su salida en intensidad.
4. La duración continua de helada solo es viable si la frecuencia horaria, los huecos y la continuidad de intervalos permiten una etiqueta reproducible; el conteo bruto de lecturas bajo cero no basta.
5. Una arquitectura multimodelo sería defendible únicamente si sus salidas son coherentes: una temperatura mínima estimada claramente ≤ 0 °C debería concordar con la clasificación, pero la clasificación y la regresión no miden exactamente lo mismo.

## 7. Protocolo propuesto antes de la fase experimental

- Congelar un archivo de configuración bajo `configs/experiments/` con semillas, ventanas, lista de variables, familias de modelos, umbral, métricas y regla de selección.
- Construir características nuevas solo desde el CSV anterior al test y guardar un inventario de cada columna, ventana y fecha de disponibilidad.
- Usar los mismos cuatro folds externos 2019–2022 para comparación con la línea base; para seleccionar hiperparámetros, utilizar validación creciente interna dentro de cada entrenamiento externo.
- Reportar por fold balanced accuracy, recall, especificidad, F1 por clase y Brier para clasificación; MAE, RMSE, R² y sesgo para regresión.
- No abrir de nuevo el test ni usar sus etiquetas como conjunto de validación. Una confirmación independiente requiere datos horarios posteriores a junio de 2024 compatibles y un protocolo definido antes de descargarlos.
- Aplicar una condición de parada: si la mejora media de BA es menor que 0,01, no mejora al menos tres de cuatro años, o empeora materialmente Brier/especificidad, detener la búsqueda y conservar el modelo oficial.

## 8. Decisión del diagnóstico

**Estado: APTO PARA DISEÑAR EXPERIMENTOS; NO APTO TODAVÍA PARA INTEGRAR UN MULTIMODELO.** Hay datos pretest suficientes para una comparación rigurosa y una hipótesis de regresión de temperatura mínima. Sin embargo, la optimización previa fue marginal, la etiqueta está concentrada en heladas (81,8 % en pretest), el test histórico ya fue utilizado y la duración continua aún no está demostrada.

El siguiente paso seguro es resolver el fallo aislado del test del frontend y completar la verificación HTTP, sin tocar el modelo oficial. Después se puede ejecutar un primer piloto pretest de regresión de temperatura mínima y de características temporales, con resultados separados y condición de parada. No se debe incorporar XGBoost, CatBoost, LightGBM, SVM ni un segundo modelo al backend hasta que una comparación temporal documente una mejora consistente y autorizada.
