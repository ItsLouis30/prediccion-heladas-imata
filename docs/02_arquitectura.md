# Arquitectura del sistema Imata Multimodelo V2

## Flujo científico

`SENAMHI GBON/RBON → descarga verificada por hash → selección IMATA → agregación horaria por fecha del CSV → 12 características oficiales → regresión logística → probabilidad/clase de helada en t+1`.

Un segundo flujo añade nueve características calculadas hasta `t` (21 en total) y usa Ridge para estimar la temperatura mínima horaria observada en `t+1`. Los dos modelos tienen objetivos y artefactos distintos. La clasificación oficial fue seleccionada con validación 2019–2022 y evaluada una vez en el test 2023–2024-06. Ridge conserva resultados de cuatro folds **pretest** y un intervalo empírico temporal; no se le atribuye un test independiente.

`src/heladas_imata/` implementa lectura, características, pipelines y XAI. `configs/` fija protocolos e integridad; `notebooks/` documenta el ciclo docente; `scripts/` contiene descarga, reproducción segura y verificaciones. Los dos pipelines usados en inferencia y sus metadatos están en `models/`; las métricas oficiales permanecen en `reports/metrics/` y las evidencias pretest de Ridge en `reports/experiments/multimodel_v2/`. La reorganización y sus hashes se detallan en [la consolidación arquitectónica](22_consolidacion_arquitectonica_v2.md).

## Flujo de aplicación

`React/TypeScript → cliente HTTP tipado → FastAPI /api/v1 y /api/v2 → pipelines .joblib verificados → respuesta JSON`. El navegador no abre CSV ni `.joblib`. FastAPI carga los modelos al iniciar y jamás ajusta parámetros durante una petición.

- **V1:** 12 características, clasificación, observaciones, métricas oficiales y explicabilidad logística en log-odds.
- **V2:** reconstrucción histórica de 21 características, salida logística más Ridge, intervalo empírico y contribuciones Ridge en °C. La observación de `t+1` solo se añade en la respuesta histórica para comparar después del hecho; no alimenta la inferencia.
- **Frontend:** siete secciones principales; `/multimodelo` permanece como ruta heredada. Las consultas histórica, manual y cuatro corridas pretest presentan ambos modelos y reutilizan una descomposición XAI visual completa. TanStack Query gestiona peticiones, caché y errores. El endpoint A/B se conserva por compatibilidad, pero ya no forma parte del Laboratorio. El asistente contextual combina respaldo determinista con Gemini opcional mediante FastAPI. Las métricas del test oficial siguen separadas de la validación pretest de Ridge.

La fecha de emisión se restringe a la cobertura del CSV. La definición del día civil, huso horario y latencia de publicación del producto SENAMHI aún no están confirmados; por ello la aplicación es de análisis histórico, no un servicio operativo.

## Despliegue y fallos

El `.joblib` logístico y el de Ridge tienen verificaciones SHA-256 y contrato de columnas. Si Ridge falta o falla, V2 responde 503 sin invalidar V1. Sin el CSV, las rutas históricas y observaciones responden 503; las inferencias manuales, métricas y explicaciones que no requieren historia siguen disponibles. CORS se configura por origen concreto y `VITE_API_BASE_URL` apunta al backend desde el build del frontend. La fuente horaria se descarga con `scripts/data/descargar_datos.py`; no se incluye en Git.

El lector histórico recorre el CSV en cada solicitud. El benchmark local pretest está en `reports/metrics/v2_http_smoke_pretest.json`; no constituye un acuerdo de latencia para Render. La disponibilidad real del CSV y el derecho de redistribución se deben resolver para habilitar historia en un despliegue público.

## Mantenimiento y evolución

Se conservan hashes, pruebas científicas, HTTP, unitarias de frontend y flujos de navegador. Una eventual evaluación externa requeriría nuevos datos compatibles, periodo fijado antes de observar resultados y protocolo separado; no se reutilizará el test histórico para ajustar V2. El [asistente Gemini opcional](20_integracion_final_multimodelo.md) no modifica las salidas científicas; el respaldo determinista funciona sin clave.

Contratos detallados: [API](06_backend_api.md), [integración V2](16_integracion_multimodelo_v2.md) y [verificación de cierre](19_verificacion_cierre_v2.md).
