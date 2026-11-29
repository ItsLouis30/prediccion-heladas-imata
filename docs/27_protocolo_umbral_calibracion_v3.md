# Protocolo congelado: umbral y calibración de probabilidades V3

**Rama:** `experiment/imata-multimodel-v3`. **Fijado antes de ejecutar este piloto:** 29-11-2026. Configuración: `configs/multimodel_v3_calibracion.json`. Este estudio es **posterior** al piloto V3 de características y modelos; se informa por separado y no reinterpreta sus criterios tras observar resultados. El test histórico 2023–junio 2024 y cualquier etiqueta externa nueva permanecen excluidos.

## Preguntas separadas

1. **Umbral:** ¿una regla elegida exclusivamente con el año anterior de calibración mejora balanced accuracy en 2019–2022 sin perder sensibilidad de helada? Cambiar el umbral no cambia las probabilidades ni Brier.
2. **Calibración Platt:** ¿una transformación aprendida exclusivamente en el año anterior mejora Brier sin perjudicar materialmente clasificación? No se ajusta un umbral nuevo para esta candidata.

La comparación oficial usa las 12 X, `SimpleImputer(median)`, `StandardScaler` y `LogisticRegression(max_iter=1000,random_state=42)` ajustados en todos los años de emisión anteriores a cada fold externo, con umbral 0,5. Se verificará por fold contra `reports/metrics/validacion_por_fold.csv` y el piloto V3 previo. No se modifica el artefacto oficial.

## Separación temporal

Para un fold externo de año de emisión `Y`: el modelo **interno** se ajusta con años `<Y−1`; el año `Y−1` se reserva únicamente para escoger umbral o entrenar el calibrador; `Y` se usa solo para evaluar. Los tamaños y fechas deben registrarse. El clasificador de umbral se vuelve a ajustar con **todos** los años `<Y` para producir probabilidades en `Y`; la selección del umbral no ve `Y`. Para Platt, el modelo base entrenado con `<Y−1` se conserva al predecir `Y`, de modo que las predicciones usadas para ajustar el calibrador y las del año externo proceden del mismo modelo. Esta desventaja de un año de entrenamiento frente al oficial se declara explícitamente; evita una calibración optimista por refit incompatible.

## Candidatos y reglas fijas

Umbrales candidatos: **0,40; 0,45; 0,50; 0,55; 0,60**. En el año de calibración, se descarta un umbral cuyo recall de helada sea menor que el recall del modelo interno a 0,5 menos **0,02**. Entre los restantes se escoge mayor balanced accuracy; empate: más cercano a 0,5 y luego menor umbral. Si ninguno cumple, se usa 0,5. No se reelige con los folds externos.

Platt: regresión logística `C=1,0`, `max_iter=1000`, semilla 42 sobre el logit de probabilidades internas truncadas a `[10⁻⁶,1−10⁻⁶]`, ajustada con el año de calibración; se evalúa con umbral 0,5. No se prueba isotónica ni una grilla adicional porque el tamaño de calibración anual es limitado.

**Éxito del umbral:** BA media exterior al menos **+0,01**, mejora en **3/4 años**, pérdida media de recall ≤0,02, ninguna pérdida anual de recall >0,05, pérdida media de especificidad ≤0,02 y Brier medio no peor por >0,005 respecto a oficial.

**Éxito de Platt:** Brier medio exterior al menos **−0,005**, mejora en **3/4 años**, pérdida media de BA ≤0,01 y pérdidas medias de recall y especificidad ≤0,02. Se reportan también accuracy, F1 de ambas clases, matrices de confusión y tiempos. Los promedios por fold son no ponderados; se muestran los resultados desfavorables.

Ninguna mejora pretest por sí sola sustituye V2. Sin un test posterior independiente y compatible, el resultado se mantiene experimental y fuera del backend/frontend.
