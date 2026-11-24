# Evaluación final del test reservado — Imata

**Estado:** test abierto y evaluado **una sola vez** con autorización expresa de fase 2. El evento irreversible consta en [test_apertura.json](../reports/metrics/test_apertura.json), con hora de Perú, hash SHA-256 de fuente, configuración, evaluador y modelo. El [notebook 07](../notebooks/07_evaluacion_final_PENDIENTE.ipynb) conserva las salidas reales de esa ejecución. Su nombre histórico incluye `PENDIENTE`, pero su contenido ya corresponde a la evaluación completada. El [script de evaluación](../scripts/evaluar_test_final.py) bloquea una segunda corrida si existe el registro o cualquiera de los artefactos principales. No se modificaron los experimentos de investigación originales.

## Protocolo aplicado

Se usó la configuración congelada y los **2 715** pares elegibles de 2015–2022 para ajustar desde cero la logística, el árbol y Random Forest. Los parámetros del imputador y escalador se aprendieron únicamente con esos pares. Mayoría y climatología mensual (mes de emisión `t`, fuerza de suavizado 20) se recalcularon solo con entrenamiento; persistencia usa la helada observada en `t`. El modelo principal, **regresión logística**, ya había sido seleccionado por los cuatro folds pretest. No se eligió método ni se cambió umbral, X, parámetros o frontera después de ver el test.

Se evaluaron fechas **objetivo** de 2023-01-01 a 2024-06-30. La fecha de emisión `t` precede en un día; el primer objetivo puede utilizar información del 2022-12-31 sin introducir su etiqueta en entrenamiento. El [constructor del test](../src/heladas_imata/final.py) utiliza la misma agregación y las mismas 12 X, exige fechas consecutivas y ≥20 TEMP válidas en ambos días. El filtro de cobertura de `t+1` define la población **retrospectiva evaluable**; no sería un requisito observable en el momento de emisión.

## Cobertura y distribución

| Periodo objetivo | Candidatos calendario | Elegibles | Excluidos |
|---|---:|---:|---:|
| 2023 | 365 | 363 | 2 |
| 2024-01 a 2024-06 | 182 | 182 | 0 |
| **Total** | **547** | **545** | **2** |

Se excluyeron 2023-03-24 (19 TEMP válidas en el día objetivo) y 2023-03-25 (19 en el día de emisión). En los 545 pares elegibles hay **380 heladas detectadas (69,7 %)** y **165 no detectadas (30,3 %)**. La prevalencia es menor que la del entrenamiento pretest (**2 220 / 2 715 = 81,8 %**); se informa como cambio descriptivo de composición, sin ajuste del modelo. La [cobertura por fecha](../reports/metrics/test_cobertura.csv) y las [predicciones guardadas](../reports/metrics/test_predicciones.csv) permiten auditar exclusiones y clases sin volver a abrir el CSV fuente.

## Resultados primarios

Todas las métricas exactas y matrices de confusión están en [test_final.csv](../reports/metrics/test_final.csv). Clase positiva: helada horaria detectada. La matriz se expresa como `TN / FP / FN / TP`.

| Método | Matriz TN / FP / FN / TP | Balanced accuracy | Recall helada | Especificidad | F1 no helada | F1 helada | Brier ↓ |
|---|---|---:|---:|---:|---:|---:|---:|
| Persistencia | 126 / 39 / 40 / 340 | 0,829187 | 0,894737 | 0,763636 | 0,761329 | 0,895916 | 0,144954 |
| Mayoría | 0 / 165 / 0 / 380 | 0,500000 | 1,000000 | 0,000000 | 0,000000 | 0,821622 | 0,225597 |
| Climatología mensual | 79 / 86 / 38 / 342 | 0,689394 | 0,900000 | 0,478788 | 0,560284 | 0,846535 | 0,143768 |
| **Regresión logística** | **143 / 22 / 42 / 338** | **0,878070** | **0,889474** | **0,866667** | **0,817143** | **0,913514** | **0,085563** |
| Árbol de decisión | 131 / 34 / 41 / 339 | 0,843022 | 0,892105 | 0,793939 | 0,777448 | 0,900398 | 0,101904 |
| Random Forest | 121 / 44 / 23 / 357 | 0,836404 | 0,939474 | 0,733333 | 0,783172 | 0,914213 | 0,094900 |

La logística superó a persistencia en balanced accuracy por **0,048884** (4,89 puntos porcentuales) y obtuvo un Brier **0,058205 menor** que la climatología mensual. La ganancia proviene sobre todo de mayor especificidad: identificó 143/165 no heladas frente a 126/165 de persistencia. Su recall de helada fue 338/380, ligeramente inferior al de persistencia (340/380). Se mantienen visibles ambos tipos de error; el resultado no es un pronóstico perfecto.

![Matriz de confusión logística](../reports/figures/test_confusion_logistica.png)

![Comparación de algoritmos y baselines](../reports/figures/test_modelos_baselines.png)

## Análisis secundarios predefinidos

**Días completos.** Hay **441** pares con 24 TEMP válidas tanto en `t` como en `t+1` (321 positivos, 120 negativos). En este subconjunto, la logística obtuvo BA **0,888668** y Brier **0,074256**; persistencia BA **0,846495**. La [tabla de sensibilidad](../reports/metrics/test_24horas.csv) es descriptiva y no sustituye el resultado primario ni selecciona un modelo diferente.

**Temporadas.** La división fijada antes de abrir el test fue mayo–septiembre frente a octubre–abril, según el **mes objetivo**. En mayo–septiembre hubo **212 positivos y solo 2 negativos** entre 214 casos; la logística clasificó ambos negativos como positivos y su BA fue **0,500000**, aunque el Brier fue 0,006849. La BA estacional depende de únicamente dos negativos y es inestable para juzgar discriminación. En octubre–abril hubo 168 positivos y 163 negativos entre 331 casos; la logística obtuvo BA **0,813650** y Brier **0,136454**, frente a BA **0,770340** de persistencia y Brier **0,231582** de climatología. La [tabla por temporada](../reports/metrics/test_temporadas.csv) informa todos los métodos; no motivó cambios.

**Errores por clase.** Los **42 falsos negativos** ocurrieron en octubre–abril y tuvieron mínima horaria objetivo entre **−3 y 0 °C** (mediana −0,6 °C); ninguno tuvo mínima ≤−5 °C. Entre los **22 falsos positivos**, 14 tenían mínima observada positiva ≤1 °C (mediana de FP 0,85 °C). Estos valores cercanos al umbral ayudan a interpretar confusiones; una mínima horaria positiva no prueba que no haya ocurrido un cruce entre lecturas. La [tabla de errores](../reports/metrics/test_errores_logistica.csv) conserva fechas y probabilidades, sin reentrenamiento.

**Calidad probabilística.** El Brier global de logística fue 0,085563. La [calibración por diez intervalos](../reports/metrics/test_calibracion.csv) muestra probabilidades medias, frecuencia observada y tamaños; **270** ejemplos caen en el intervalo 0,9–1,0, con media predicha 0,988951 y frecuencia observada 0,992593. Los intervalos intermedios tienen menos observaciones, de modo que sus diferencias respecto a la diagonal son descriptivas. No se aplicó recalibración.

![Calibración de logística](../reports/figures/test_calibracion_logistica.png)

![Clases por temporada](../reports/figures/test_temporadas_clases.png)

## Comprobación posterior y límites

El [verificador de resultados guardados](../scripts/verification/verificar_final_guardado.py) recalculó independientemente las seis matrices y métricas desde el archivo de predicciones, con diferencia máxima **1,11×10⁻¹⁶**, y comprobó hash, pasos y dimensión del `.joblib`. Esta comprobación **no reabrió el CSV test ni reentrenó**. Las seis pruebas unitarias, incluidas dos con fechas sintéticas para el constructor del test, pasaron.

La evidencia apoya la generalización retrospectiva de la logística en **Imata y fechas elegibles del intervalo reservado**, bajo el producto horario disponible. La etiqueta es helada detectada en lecturas horarias, no mínima continua certificada ni daño agrícola. La zona horaria y latencia de publicación del CSV siguen sin confirmarse; no corresponde hablar de día civil peruano demostrado, alerta oficial ni funcionamiento actual. La alta concentración estacional y los pocos negativos de mayo–septiembre limitan las conclusiones por temporada. La selección por cobertura futura excluye días problemáticos y debe declararse al interpretar las métricas.
