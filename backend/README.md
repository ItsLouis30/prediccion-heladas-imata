# Backend FastAPI — Imata

Explicabilidad: `GET /api/v1/explain/global`, `POST /api/v1/explain/features`, `POST /api/v1/explain/historical` y `POST /api/v1/explain/scenarios`. Contratos y límites en [docs/08_explicabilidad_xai.md](../docs/08_explicabilidad_xai.md).

API histórica bajo `/api/v1` y multimodelo bajo `/api/v2`. Carga una vez los dos pipelines de `models/`, verifica sus SHA-256 y contratos de 12 y 21 características. Usa `src/heladas_imata/` para agregar observaciones y predecir; lee métricas guardadas. **No entrena ni recalcula el test.** La carga de integridad es compartida; cada servicio valida además la estructura y el orden propios de su pipeline. Arquitectura y contratos: [API](../docs/06_backend_api.md) y [consolidación V2](../docs/22_consolidacion_arquitectonica_v2.md).

## API V2 integrada y asistente

`POST /api/v2/multimodel/historical` acepta estación y fecha; `POST /api/v2/multimodel/features` acepta las 21 claves de Ridge (12 compartidas con logística); `GET /api/v2/ridge/global` entrega coeficientes estandarizados de Ridge; `GET /api/v2/multimodel/oof` expone únicamente validación pretest guardada. `POST /api/v2/assistant` recibe `mode` (`historical`, `features` o `comparison`), pregunta, historial acotado y el contexto correspondiente. El servidor recalcula las salidas confiables: nunca usa cifras predictivas suministradas por el navegador. Responde `answer`, `recommendations`, `evidence_fields`, `provider_status` y `model_version`.

Gemini se habilita opcionalmente con `GEMINI_API_KEY` **solo en el backend** y `IMATA_GEMINI_MODEL` si se requiere. El backend lee el `.env` local de la raíz sin sobrescribir variables del entorno. Sin clave, ante cuota agotada o error, se devuelve una interpretación determinista. `google-genai` y `python-dotenv` están fijados en `requirements.txt`; hay JSON estructurado validado, timeout HTTP solicitado de 8 s sin reintentos automáticos, límite de 20 peticiones por minuto y caché de 5 minutos. El timeout **no garantiza** 8 s de extremo a extremo. Se verificó una respuesta auténtica con `gemini-3.5-flash-lite` mediante sobreescritura temporal; el `gemini-3.8-flash` configurado devolvió fallback durante la sesión. Ver [resultados, latencias y límites](../docs/23_verificacion_real_gemini.md).

## Ejecución local (PowerShell, desde la raíz del proyecto)

```powershell
.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
python -m pip install -e .
python scripts/data/descargar_datos.py
$env:IMATA_CORS_ORIGINS='http://localhost:5173'
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Abrir `http://127.0.0.1:8000/docs`. Si no se configura el CSV, la inferencia manual, métricas y comparación siguen disponibles; las rutas históricas y observaciones responden 503. Los dos modelos y sus JSON deben existir en `models/`.

## Pruebas

```powershell
python -m unittest discover -s backend/tests -v
```

Las **20 pruebas HTTP y 3 subpruebas** usan un CSV sintético para historia y los artefactos reales. Cubren OpenAPI, CORS, entradas inválidas, ventana temporal, ausencia de fuga al modificar sintéticamente `t+1`, CSV ausente o corrupto, horas duplicadas, contratos V1/V2, métricas, XAI, asistente y ausencia de `fit()`. No recalculan métricas del test. Se ejecutaron 20/20 con loopback permitido el 29-11-2026. Para comprobar una fecha real **pretest** y tiempos locales: `python -m scripts.verification.verificar_http_v2` desde la raíz, con el CSV ya descargado.

## Render

El Blueprint de la raíz crea el backend y el sitio estático, fija Python 3.12.4, enlaza las URLs públicas y solicita `GEMINI_API_KEY` como secreto. El build verifica el recorte versionado de Imata de aproximadamente 3 MB mediante `scripts/data/preparar_render.py --solo-verificar`; no depende del servidor SENAMHI ni de un disco persistente. El CSV nacional original permanece fuera de Git. El inicio es `uvicorn backend.app.main:app --host 0.0.0.0 --port $PORT` y el health check estricto es `/api/v1/readiness`.

`IMATA_CORS_ORIGINS` solo admite orígenes HTTP(S) concretos, separados por comas; se rechazan `*` y rutas. Los dos `.joblib` y sus JSON ya están centralizados en Git. La preparación, verificación posterior, limitaciones del plan gratuito y reversión están documentadas en [despliegue en Render](../docs/25_despliegue_render.md).
