# Backend FastAPI — Imata

Explicabilidad: `GET /api/v1/explain/global`, `POST /api/v1/explain/features`, `POST /api/v1/explain/historical` y `POST /api/v1/explain/scenarios`. Contratos y límites en [docs/08_explicabilidad_xai.md](../docs/08_explicabilidad_xai.md).

API retrospectiva real bajo `/api/v1`. Carga una vez `models/logistica_imata_v1.joblib`, verifica SHA-256 y contrato de 12 características. Usa `src/heladas_imata/` para agregar observaciones y predecir; lee métricas finales guardadas. **No entrena ni recalcula el test.** Arquitectura y contratos completos: [docs/06_backend_api.md](../docs/06_backend_api.md).

## API V2 integrada y asistente

`POST /api/v2/multimodel/historical` acepta estación y fecha; `POST /api/v2/multimodel/features` acepta las 21 claves de Ridge (12 compartidas con logística); `GET /api/v2/ridge/global` entrega coeficientes estandarizados de Ridge; `GET /api/v2/multimodel/oof` expone únicamente validación pretest guardada. `POST /api/v2/assistant` recibe `mode` (`historical`, `features` o `comparison`), pregunta, historial acotado y el contexto correspondiente. El servidor recalcula las salidas confiables: nunca usa cifras predictivas suministradas por el navegador. Responde `answer`, `recommendations`, `evidence_fields`, `provider_status` y `model_version`.

Gemini se habilita opcionalmente con `GEMINI_API_KEY` **solo en el backend** y `IMATA_GEMINI_MODEL` si se requiere. Sin clave, ante cuota agotada o error, se devuelve una interpretación determinista. El SDK `google-genai` está fijado en `requirements.txt`; hay JSON estructurado validado, timeout de 8 s, límite de 20 peticiones por minuto y caché de 5 minutos. Las pruebas cubren contrato y respaldo mediante mocks. **No se ha verificado una llamada auténtica al proveedor porque no hay clave configurada.** Datos enviados y límites: [integración final](../docs/20_integracion_final_multimodelo.md).

## Ejecución local (PowerShell, desde la raíz del proyecto)

```powershell
.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
python -m pip install -e .
python scripts/data/descargar_datos.py
$env:IMATA_CORS_ORIGINS='http://localhost:5173'
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Abrir `http://127.0.0.1:8000/docs`. Si no se configura el CSV, `/predict/features`, `/model/metrics` y `/model/comparison` siguen disponibles; `/observations` y `/predict/historical` responden 503. El modelo y su JSON deben existir en `models/`.

## Pruebas

```powershell
python -m unittest discover -s backend/tests -v
```

Las 19 pruebas HTTP y 3 subpruebas usan un CSV sintético para historia y los artefactos reales. Cubren OpenAPI, CORS, entradas inválidas, ventana temporal, ausencia de fuga al modificar sintéticamente `t+1`, CSV ausente o corrupto, horas duplicadas, contratos V1/V2, métricas, XAI, asistente y ausencia de `fit()`. No recalculan métricas del test. Se ejecutaron 19/19 con loopback permitido el 29-11-2026. Para comprobar una fecha real **pretest** y tiempos locales: `python -m scripts.verification.verificar_http_v2` desde la raíz, con el CSV ya descargado.

## Render

Raíz del servicio: `prediccion_heladas_imata/`. Build: `pip install -r backend/requirements.txt && pip install --no-deps -e .`. Start: `uvicorn backend.app.main:app --host 0.0.0.0 --port $PORT`. Fijar Python 3.12 y `IMATA_CORS_ORIGINS` al origen exacto del frontend. El `.joblib` y JSON pequeños se permiten en Git. Para consultas históricas, ejecutar `python scripts/data/descargar_datos.py` durante la preparación del servicio o montar `data/raw/senamhi_estaciones.csv` en almacenamiento persistente. Sin el CSV, la API conserva inferencia por 12 características y métricas, pero las rutas históricas responden 503.

`IMATA_CORS_ORIGINS` solo admite orígenes HTTP(S) concretos, separados por comas; se rechazan `*` y rutas. La lectura del CSV recorre la fuente en cada consulta histórica: medir latencia bajo la carga real prevista antes de ofrecer la interfaz públicamente. La disponibilidad y el derecho de redistribución del CSV siguen siendo decisiones necesarias para habilitar la historia en Render.
