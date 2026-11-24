# Verificación de integración XAI por HTTP real

**Fecha:** 2026-11-24. **Entorno:** Python 3.12 del `.venv`, Uvicorn ligado solo a `127.0.0.1:8765`; cliente `urllib.request` en un proceso distinto. Servidor detenido al terminar. Script reproducible: `scripts/verification/smoke_xai_http.py`. Ejecutar primero `python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8765` y después `python scripts/verification/smoke_xai_http.py` desde la raíz con el entorno virtual. El CSV local verificado estaba disponible para la ruta histórica. Se inspeccionaron los contratos Pydantic y OpenAPI mediante el código y las pruebas HTTP existentes.

| Método y ruta | HTTP | Tiempo observado | Campos verificados |
|---|---:|---:|---|
| GET `/api/v1/explain/global` | 200 | 132,98 ms | `model_version`, `intercept_log_odds`, `features` (12), `transformation`, `limitations` |
| POST `/api/v1/explain/features` | 200 | 105,46 ms | Clase, probabilidad, umbral, 12 aportes, logit y reconstrucción |
| POST `/api/v1/explain/historical` | 200 | 1039,87 ms | Emisión `2022-12-30`, objetivo `2022-12-31`, 12 aportes |
| POST `/api/v1/explain/scenarios` | 200 | 21,99 ms (A=B); 19,57 ms (A≠B) | Ambas explicaciones, diferencia en puntos porcentuales, cambios de log-odds, cambio de clase y advertencias |

Estos tiempos son mediciones aisladas locales, no una prueba de carga ni garantía de latencia. La respuesta global tiene exactamente los 12 nombres congelados; sus odds ratios coinciden numéricamente con `exp(coeficiente)`, conserva unidades y describe asociaciones del modelo sin afirmar causalidad. El orden global es por magnitud, mientras que cada explicación local respeta el orden fijo de entrada.

Para la entrada manual `{tmin_t:-3, tmax_t:8, tmean_t:1, rh_t:65, rain_t:0, tmin_lag1:-2, tmin_lag2:-1, tmin_lag7:-4, tmin_mean3:-2, rh_lag1:70, day_sin:0.5, day_cos:-0.8}`, el logit reconstruido fue **6,439233608848797**. `sigmoid(logit)`, `frost_probability` HTTP y `predict_proba` del `.joblib` fueron **0,9984049177307623**; diferencia **0,0**, bajo tolerancia `1e-12`. Clase 1 y umbral 0,5 coherentes. Con `tmin_lag7:null`, la respuesta identificó `imputed_features:["tmin_lag7"]`.

Escenarios idénticos devolvieron diferencia **0 puntos porcentuales**. Al cambiar solo `tmin_t` de −3 a −1, la diferencia observada fue **−0,005243387903364205 puntos porcentuales**; coincidió con `100 × (P_B − P_A)`, y la suma de cambios de contribución coincidió con el cambio de logit. Es un cálculo descriptivo del modelo, no una intervención causal.

La ruta histórica usa `historical_features`, que lee desde `t−7` hasta `t` y llama a `aggregate_daily`; la prueba de demostración se fijó de antemano en 2022 y no consultó la etiqueta siguiente. La respuesta señala la siguiente fecha calendario. La construcción y exclusión de `t+1` también están cubiertas por pruebas existentes.

**Solicitudes negativas:** precipitación negativa, humedad `"NaN"`, estación distinta de IMATA y seno fuera de rango devolvieron **422**, con campo `detail`; ningún 500. Las suites ejecutadas en este turno pasaron: **9/9 científicas** y **13/13 del backend**. `TestClient` necesitó sockets locales fuera del sandbox; el smoke test usó HTTP real hacia Uvicorn.

El smoke test no reentrenó, no accedió a etiquetas del test, no ejecutó el notebook 07 ni modificó el modelo. Las respuestas XAI siguen limitadas a inferencia retrospectiva; zona horaria y latencia de publicación de SENAMHI no confirmadas.
