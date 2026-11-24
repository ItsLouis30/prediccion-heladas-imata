# Análisis del ciclo de vida de ML supervisado de la profesora

> **Nota de trazabilidad:** la columna de estado refleja el cierre de la fase 1, antes de abrir el test. La fase 2 y su evaluación completada se documentan en [04_evaluacion_final.md](04_evaluacion_final.md).

**Fuente primaria leída íntegramente:** [Notas de ML Supervisado - Ciclo de vida](referencias/notas_ml_supervisado_ciclo_vida.pdf), 15 páginas. La copia de referencia está dentro del proyecto. La numeración indicada a continuación corresponde a páginas físicas del PDF. Se revisaron también las figuras y bloques de código incrustados como imágenes. La tabla conserva **el orden exacto de sus diez fases**. Su cuadro de síntesis está en p. 14.

| Fase del PDF | Página | Contenido real y criterio | Aplicación a Imata | Notebook | Estado fase 1 |
|---|---:|---|---|---|---|
| 1. Definición del problema | 1 | Tarea de clasificación/regresión, etiqueta, entradas, métricas; consultar expertos del dominio; ejemplo de deserción con recall. | Clasificación de helada horaria detectada en siguiente fecha, X disponibles hasta `t`; BA primaria y recall/especificidad. | `01_definicion_problema.ipynb` | Verificado |
| 2. Recolección de datos | 2 | Localizar fuente, confirmar etiquetas, volumen y representatividad; origen, periodicidad, cobertura y condiciones éticas/legales. | CSV SENAMHI, Imata, procedencia y cobertura pretest; no incorporar CSV grande al repo. | `02_recoleccion_datos.ipynb` | Verificado |
| 3. Preparación de datos | 2–4 | Nulos, inconsistencias, codificación, escalado cuando proceda, EDA, outliers, correlación, desbalance y SMOTE; recomienda pipelines. | Agregación diaria y rezagos; ≥20 TEMP en ambos días; imputación dentro de entrenamiento; escalado solo en logística. SMOTE y eliminación por correlación se **discuten, no aplican** por metodología congelada y riesgo temporal. | `03_preparacion_datos.ipynb` | Verificado |
| 4. División de datos | 4–5 | Train/test, ejemplo 80/20 aleatorio estratificado con semilla 42. | Separación **cronológica** por fechas objetivo: validaciones 2019–2022, test 2023–2024-06 sellado. La estratificación aleatoria del ejemplo rompería el orden temporal. | `04_division_cronologica.ipynb` | Verificado |
| 5. Selección del modelo | 5–6 | Tabla de algoritmos de clasificación/regresión; interpretabilidad, volumen, ruido y cómputo; comparar varios modelos. | Logística, árbol, Random Forest y tres baselines; elección final mediante BA media pretest. | `05_seleccion_entrenamiento.ipynb` | Verificado |
| 6. Entrenamiento | 6–7 | `fit(X_train,y_train)` y ejemplos de los tres algoritmos; validación cruzada opcional descrita en pp. 7–8. | Pipelines con imputer y escalado dentro de cada fold; entrenamiento creciente 2015–2018→2015–2021. | `05_seleccion_entrenamiento.ipynb`, `06_validacion_comparacion.ipynb` | Verificado |
| 7. Evaluación | 8–9 | Métricas en datos no vistos; múltiples métricas; recall/F1 ante desbalance; ejemplo con Iris. | Validación temporal verificada; **evaluación final en test pendiente** y bloqueada en notebook 07. | `06_validacion_comparacion.ipynb`, `07_evaluacion_final_PENDIENTE.ipynb` | Pendiente |
| 8. Optimización de hiperparámetros | 10–11 | Grid, Random y búsqueda bayesiana; `GridSearchCV` con validación; recomienda fase después de 7. | Se registra la etapa, pero **no se realiza**: configuración original congelada. Una futura investigación requeriría nuevo protocolo. | `06_validacion_comparacion.ipynb` | Pendiente |
| 9. Implementación | 12 | Entorno, serialización joblib/pkl/ONNX, API, integración, shadow/A-B. | Arquitectura FastAPI y contrato previstos; exportación de pipeline y API **fase 2/3**, sin servicio actual. | `07_evaluacion_final_PENDIENTE.ipynb` y `docs/02_arquitectura.md` | Pendiente |
| 10. Mantenimiento | 12–13 | Monitoreo, drift, retraining, validaciones continuas, versiones, auditoría/MLOps. | Plan de monitoreo y reentrenamiento condicionado a disponer de datos actualizados y definiciones horarias confirmadas. | `docs/02_arquitectura.md` | Pendiente |

## Orden y detalles metodológicos

La secuencia formal es **problema → recolección → preparación → división → selección → entrenamiento → evaluación → optimización → implementación → mantenimiento** (pp. 1–14). Dentro de entrenamiento, el PDF inserta la validación cruzada como opcional (pp. 7–8). La evaluación formal se expone con test no visto (pp. 8–9), y luego tuning (pp. 10–11). La tabla final (p. 14) resume train/validation/test, aunque el ejemplo de división de pp. 4–5 muestra train/test aleatorio estratificado.

En este proyecto, la lógica de limpieza y creación de atributos se define antes de entrenar, pero **los parámetros aprendidos** de imputación y escalado se estiman dentro de cada fold. Este detalle operativo evita fuga y concreta la recomendación de pipelines de pp. 3–4. La división cronológica sustituye `train_test_split(stratify=y)` y k-fold aleatorio porque las observaciones son una serie temporal y la pregunta exige predecir una fecha futura.

## Técnicas y métricas que sí aparecen en el PDF

- Codificación Label/One-Hot, normalización/escalado, análisis de outliers, correlaciones Pearson/Spearman, desbalance y SMOTE (pp. 2–3). Aquí no hay X categóricas; no se usa SMOTE ni se eliminan variables congeladas.
- `Pipeline` y `StandardScaler`; el ejemplo aplica escalado a Random Forest, aunque el propio texto señala que este algoritmo requiere menos preparación (pp. 3–4). Aquí se escala solo la logística, conforme al piloto.
- Regresión logística, árbol y Random Forest entre varios clasificadores; selección por interpretabilidad, volumen y ruido (pp. 5–7).
- Validación cruzada k-fold opcional; métricas promediadas entre folds (pp. 7–8). Adaptación local: folds cronológicos crecientes y promedio anual no ponderado.
- Precisión, recall, F1, reporte de clasificación y matriz de confusión en pp. 8–9 y 14. **Balanced accuracy, especificidad y Brier son adiciones del proyecto** para medir ambas clases y probabilidades; no se atribuyen al PDF.
- Grid Search, Random Search y optimización bayesiana para hiperparámetros (pp. 10–11); no forman parte de la fase actual.
- Serialización, API, pruebas en producción, monitoreo de drift y retraining (pp. 12–13); se documentan para fases posteriores.

## Precauciones al adaptar ejemplos docentes

Los fragmentos son ilustrativos, no una implementación a copiar: el código de la p. 9 asigna `accuracy_score` a una variable llamada `precision` y calcula una variable llamada `f1` con `precision_score`; esos nombres no corresponden a las funciones mostradas. El ejemplo de p. 11 usa `GridSearchCV(cv=5)` sin control temporal, apropiado como explicación general pero no para esta serie diaria. En nuestro código las métricas se calculan con funciones correctas y se contrastan contra el piloto; no se ejecuta el código de las capturas. La descripción de p. 8 llama “DL” a tres clasificadores tradicionales; este proyecto los trata como ML supervisado tradicional.

## Diferencias frente a la investigación ya congelada

| Punto | PDF | Decisión local respaldada |
|---|---|---|
| División | Ejemplo aleatorio estratificado 80/20 (pp. 4–5) | Validación temporal 2019–2022 y test futuro reservado, para respetar disponibilidad. |
| Tuning | Fase 8 después de evaluación (pp. 10–11) | No se repite tuning: parámetros ya congelados antes del test; así se preserva la prueba final. |
| Métricas | Precisión, recall, F1 y matriz (pp. 8–9, 14) | BA, especificidad y Brier adicionales, por prevalencia de helada y evaluación probabilística. |
| Despliegue | Fase 9 (p. 12) | Plan arquitectónico ahora; implementación posterior tras test y verificación de disponibilidad. |
| Mantenimiento | Fase 10 (pp. 12–13) | Plan condicionado: no existe sistema operativo actual ni flujo confirmado de datos recientes. |

**Estado de trazabilidad:** implementado significa que hay código/notebook de fase 1; verificado significa que se ejecutó o contrastó. Los resultados de ejecución se consignan en `README.md` y `reports/metrics/`. Las fases 7 test, 9 y 10 no se presentan como completadas.

La recomendación de consultar especialistas del dominio (p. 1) sigue **pendiente de revisión externa**; esta fase documenta el problema con fuentes y resultados, sin fingir esa consulta.
