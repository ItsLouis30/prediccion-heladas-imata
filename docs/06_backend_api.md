# API FastAPI — contratos V1 y V2

## Implementación

`backend/app/main.py` define rutas HTTP y CORS; `schemas.py` define contratos Pydantic de entrada y salida publicados en OpenAPI; `core.py` carga el modelo una vez al iniciar y verifica SHA-256, orden de atributos y clases; `services.py` lee observaciones, construye X hasta `t`, llama a `heladas_imata.inference.predict_features` y lee métricas guardadas. No se llama a `fit()` ni se recalcula el test. Si el modelo falta o falla su integridad, la API queda `degraded` y la inferencia responde 503. Nunca acepta modelos subidos por usuarios.

La fuente horaria procede de `data/raw/senamhi_estaciones.csv`, obtenido y verificado con `scripts/data/descargar_datos.py`. `IMATA_SOURCE_CSV` queda como sobreescritura opcional para pruebas, pero el funcionamiento normal no depende de otra carpeta. La predicción histórica lee solo fechas entre `t−7` y `t`, y reutiliza `heladas_imata.features.aggregate_daily`; no consulta `t+1`. El lector rechaza encabezados incompatibles, fechas u horas inválidas, horas duplicadas y valores no finitos con 503 descriptivo. Observaciones admite IMATA, un intervalo máximo de 31 días horarios o 366 diarios, `limit≤200` y `offset≥0`. Fechas permitidas: 2015-01-01 a 2024-06-30; la emisión debe tener objetivo dentro de esa cobertura.

## Rutas

| Método y ruta | Entrada | Resultado |
|---|---|---|
| `GET /api/v1/health` | — | Estado API, modelo, versión y disponibilidad de CSV |
| `GET /api/v1/stations` | — | IMATA y metadatos verificados |
| `GET /api/v1/observations` | `station`, `start_date`, `end_date`, `resolution=daily|hourly`, `offset`, `limit` | Observaciones reales paginadas y cobertura |
| `POST /api/v1/predict/historical` | `station`, `emission_date` | Clase/probabilidad de la siguiente fecha del CSV |
| `POST /api/v1/predict/features` | Las 12 X congeladas, numéricas y finitas | Clase/probabilidad sin fecha asociada |
| `GET /api/v1/model/metrics` | — | Seis filas guardadas de `test_final.csv` y periodos |
| `GET /api/v1/model/comparison` | — | Comparación final; logística seleccionada pretest |
| `POST /api/v1/explain/features` | Las 12 X | Probabilidad, coeficientes y contribuciones en log-odds |
| `GET /api/v1/explain/global` | — | Coeficientes, escalado y medianas del clasificador |
| `POST /api/v1/explain/historical` | `station`, `emission_date` | Explicación de fecha histórica |
| `POST /api/v1/explain/scenarios` | Dos vectores de 12 X | Comparación descriptiva A/B |
| `POST /api/v2/multimodel/features` | Las 21 X de Ridge | Salidas logística y Ridge, intervalo y XAI |
| `POST /api/v2/multimodel/historical` | `station`, `emission_date` | Reconstrucción histórica y observación t+1 para contraste |
| `GET /api/v2/multimodel/oof` | `offset`, `limit≤200` | Casos fuera de muestra de validación pretest |

Para `predict/features`, enviar `tmin_t`, `tmax_t`, `tmean_t`, `rh_t`, `rain_t`, `tmin_lag1`, `tmin_lag2`, `tmin_lag7`, `tmin_mean3`, `rh_lag1`, `day_sin`, `day_cos`. La API los ordena antes de inferir. Campos omitidos, adicionales, no finitos o fuera de rangos físicos básicos se rechazan (422); no se imputan ausencias de la petición pública. El pipeline conserva su imputador entrenado para valores faltantes internos del cálculo histórico.

## Ejemplos

```json
{"station":"IMATA","emission_date":"2022-12-30"}
```

Enviar a `POST /api/v1/predict/historical`. Con el CSV original disponible, esa fecha produjo clase 1 y probabilidad 0,5330675661 mediante el modelo exportado. Pertenece al periodo de entrenamiento definitivo: es una comprobación mecánica, **no** una métrica de generalización. La respuesta añade `target_date`, `threshold`, `model_version`, fuente y limitaciones.

Respuesta real abreviada (se omite aquí solo la lista textual `limitations`):

```json
{"station":"IMATA","emission_date":"2022-12-30","target_date":"2022-12-31","frost_class":1,"frost_probability":0.5330675660946533,"threshold":0.5,"model":"regresion_logistica","model_version":"1.0.0"}
```

```json
{"tmin_t":-3,"tmax_t":8,"tmean_t":1,"rh_t":65,"rain_t":0,"tmin_lag1":-2,"tmin_lag2":-1,"tmin_lag7":-4,"tmin_mean3":-2,"rh_lag1":70,"day_sin":0.5,"day_cos":-0.8}
```

Enviar a `POST /api/v1/predict/features` o `/api/v1/explain/features`. Los errores usan `detail` de FastAPI (422 validación, 503 modelo/CSV ausente, 404 fecha sin registros). OpenAPI interactivo: `/docs`; esquema JSON: `/openapi.json`.

## Rutas experimentales V2 y frontend React

La API V1 y el modelo oficial no se reemplazan. El módulo experimental añade las tres rutas V2 de la tabla. Ridge se carga con SHA-256 independiente y, si el artefacto no está disponible, sus rutas de inferencia responden 503 sin degradar V1. Las contribuciones logísticas están en log-odds y las Ridge en °C. El intervalo es empírico, sin garantía nominal para series temporales dependientes. Ver [integración multimodelo V2](16_integracion_multimodelo_v2.md).

Consultar `/health` al iniciar; `/stations` para contexto; `/observations` para gráficos paginados; `/predict/historical` si existe el CSV o `/predict/features` con 12 X; `/model/metrics` y `/model/comparison` para tablas; `/explain/features` para contribuciones. CORS permite por defecto solo `http://localhost:5173`; `IMATA_CORS_ORIGINS` admite una lista de orígenes HTTP(S) concretos separados por comas, sin `*` ni rutas. La API no afirma alerta oficial ni zona horaria/latencia verificadas.

## Verificación y límites

El 29-11-2026, `.venv\Scripts\python.exe -m unittest discover -s backend/tests -v` pasó **17/17** pruebas HTTP en un entorno con loopback permitido. Cubrieron salud, OpenAPI, CORS, validación, ventana hasta `t`, ausencia de fuga al variar sintéticamente `t+1`, recursos ausentes o corruptos, datos duplicados, métricas, XAI y los tres contratos V2. Una prueba bloquea `Pipeline.fit` durante las llamadas. El smoke con el CSV local consultó solo **2022-08-15** y registró estados y tiempos en `reports/metrics/v2_http_smoke_pretest.json`; no reabrió el test final. Los tiempos corresponden a una ejecución local, no a una garantía de despliegue.

La etiqueta es helada detectada en lecturas horarias ≤0 °C en la **siguiente FECHA del CSV**. Zona horaria y latencia SENAMHI no confirmadas: servicio retrospectivo, no alerta en tiempo real. Solo IMATA fue evaluada. La fuente histórica no viaja con el repositorio y debe resolverse para desplegar consultas por fecha. Los coeficientes describen asociaciones condicionales, no causalidad.

La API lee por fragmentos el CSV completo en cada petición histórica. Para un despliegue público con uso frecuente, medir latencia y decidir cómo suministrar una copia autorizada y validada de la serie IMATA. El estado `historical_data_available` indica que existe un archivo configurado; una petición real comprueba su estructura y registros.

# Extensión de contratos Imata V2 (29-11-2026)

La especificación OpenAPI en `/openapi.json` es el contrato ejecutable. `POST /api/v2/multimodel/features` recibe exactamente las 21 claves de `RIDGE_FEATURES`, todas presentes y con valor numérico finito o `null`; las primeras 12 mantienen el orden oficial de logística. Humedad y estacionalidad respetan sus límites físicos; amplitudes, desviaciones y lluvias acumuladas no pueden ser negativas. Responde ambas explicaciones, intervalo empírico, acuerdo, fuente y limitaciones. `POST /api/v2/multimodel/historical` recibe `{ "station": "IMATA", "emission_date": "YYYY-MM-DD" }` y usa solo observaciones hasta esa fecha para las entradas. `GET /api/v2/ridge/global` lee 21 coeficientes del pipeline cargado y sus unidades. `GET /api/v2/multimodel/oof` pagina predicciones guardadas de 2019–2022.

`POST /api/v2/assistant` acepta `{ "mode": "historical", "emission_date": "YYYY-MM-DD", "question": "...", "history": [] }`, o `mode: "features"` con `features` de 21 claves, o `mode: "comparison"` con `features` y `scenario_b`. `question` tiene máximo 500 caracteres y `history` máximo seis turnos de 500 caracteres. El backend recalcula el resultado desde la fecha o características y devuelve `{ answer, recommendations, evidence_fields, provider_status, context_mode, model_version }`. `provider_status` distingue `gemini` de `fallback`. La clave del proveedor nunca cruza el contrato HTTP. Existe límite por IP de 20 solicitudes/minuto en memoria por proceso. El detalle de privacidad, timeout, caché y respaldo está en [integración final](20_integracion_final_multimodelo.md).
