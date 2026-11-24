# Plan de implementación del frontend de Imata

**Estado:** guía de traspaso para el compañero y su agente. No hay frontend implementado. Este plan fija el contrato técnico y los criterios de aceptación; diseño visual, prioridades y despliegue pueden ajustarse cuando lleguen nuevos requisitos. El frontend consumirá el modelo existente mediante FastAPI, sin entrenar ni calcular predicciones por su cuenta.

## 1. Punto de partida y alcance

- Proyecto: `prediccion_heladas_imata/`; backend en `backend/app/`, paquete científico en `src/heladas_imata/`, frontend por crear en `frontend/`.
- API versionada bajo `/api/v1`; documentación OpenAPI local en `http://127.0.0.1:8000/docs` y esquema JSON en `/openapi.json`. Leer [backend/README.md](../backend/README.md), [contratos de API](06_backend_api.md), [guía XAI](08_explicabilidad_xai.md) y [verificación HTTP](09_verificacion_integracion_xai.md) antes de codificar.
- Propuesta técnica inicial: React + TypeScript + Vite, cliente HTTP tipado y componentes reutilizables. No fijar todavía librería visual, paleta, marca ni navegación definitiva: el usuario aportará esos detalles.
- Ámbito visible: estación **IMATA** y periodo histórico cubierto. Mostrar siempre que la predicción es para la siguiente fecha del CSV y que no constituye alerta oficial ni pronóstico operativo.

## 2. Arquitectura propuesta

```text
frontend/ (React + TypeScript)
  src/app/           configuración, rutas y composición
  src/api/           cliente HTTP, tipos OpenAPI, manejo de errores
  src/features/      formularios, predicción histórica, observaciones, XAI, métricas
  src/components/    elementos visuales compartidos
  src/lib/           fechas, unidades y formato de probabilidad
  src/tests/         pruebas de contrato y flujos
              ↓ HTTP JSON /api/v1
backend/app/ (FastAPI) → src/heladas_imata/ → modelo definitivo
                         ↘ CSV local para historia y observaciones
```

Mantener una sola base URL configurable por entorno, por ejemplo `VITE_API_BASE_URL=http://127.0.0.1:8000`; esa variable es pública y no debe contener secretos. FastAPI acepta por defecto `http://localhost:5173`; si Vite usa otro origen, configurar `IMATA_CORS_ORIGINS` en el backend. El navegador no debe acceder al CSV ni cargar el `.joblib` directamente.

## 3. Contratos que debe consumir

| Función | Endpoint | Notas de interfaz |
|---|---|---|
| Disponibilidad | `GET /api/v1/health` | Diferenciar `model_loaded` y `historical_data_available`; no ocultar el modo manual si falta el CSV. |
| Estación | `GET /api/v1/stations` | Mostrar cobertura, coordenadas y límites; solo IMATA. |
| Observaciones | `GET /api/v1/observations` | `station`, `start_date`, `end_date`, `resolution`, `offset`, `limit`; respetar paginación y límites de intervalo. |
| Predicción manual | `POST /api/v1/predict/features` | Doce claves numéricas obligatorias; `null` explícito para dato ausente. Mostrar probabilidad, clase, umbral, fuente, ámbito y límites. |
| Predicción histórica | `POST /api/v1/predict/historical` | `{"station":"IMATA","emission_date":"2022-12-30"}`; mostrar fecha de emisión y fecha objetivo. Requiere CSV. |
| Métricas | `GET /api/v1/model/metrics` y `/comparison` | Datos finales guardados; etiquetarlos como evaluación histórica, no rendimiento en tiempo real. |
| Explicación global | `GET /api/v1/explain/global` | Coeficientes, odds ratios, unidades e imputación; el orden de respuesta es por magnitud. |
| Explicación local | `POST /api/v1/explain/features` o `/historical` | Aportes en **log-odds**, valores usados e imputados, probabilidad reconstruida. |
| Escenarios | `POST /api/v1/explain/scenarios` | `original` y `modified` contienen el mismo contrato de doce variables; diferencia en **puntos porcentuales**. No presentar como efecto causal. |

El contrato real está en [schemas.py](../backend/app/schemas.py). Los nombres de `FeaturesIn` son `tmin_t`, `tmax_t`, `tmean_t`, `rh_t`, `rain_t`, `tmin_lag1`, `tmin_lag2`, `tmin_lag7`, `tmin_mean3`, `rh_lag1`, `day_sin`, `day_cos`. El orden de las claves JSON es libre; el backend las ordena antes del pipeline. Tomar las unidades de [metadatos del modelo](../models/logistica_imata_v1.json). No inventar valores por defecto meteorológicos para conseguir una respuesta; si se ofrecen ejemplos, etiquetarlos como demostración.

## 4. Flujos propuestos y orden de trabajo

1. **Base de integración:** crear el proyecto TypeScript, cliente HTTP con timeout y errores tipados, configuración de base URL y tipos derivados de OpenAPI o revisados contra él. Verificar `health` y CORS desde navegador local.
2. **Pantalla inicial y evidencia:** explicar la pregunta predictiva, estación, periodo, ODS 13 y límites. Mostrar métricas guardadas con su periodo y método; no recalcularlas en el navegador.
3. **Predicción histórica:** selector de fecha de emisión dentro de la cobertura, resultado para el día siguiente, observaciones cercanas y estados de carga. Si `historical_data_available=false` o llega 503, informar que el CSV no está alojado; mantener accesibles las funciones manuales.
4. **Formulario manual:** doce campos con nombres, descripciones y unidades; validación equivalente a Pydantic (números finitos, humedad 0–100 %, precipitación ≥0, seno/coseno −1 a 1). Enviar `null` de forma explícita si el usuario decide dejar un valor ausente. Mostrar clase y probabilidad sin convertirlas en certeza.
5. **Explicabilidad:** vistas global y local; distinguir coeficiente de aporte, log-odds de probabilidad, valor original de imputado. Presentar los aportes positivos y negativos según respuesta del servidor y las limitaciones de XAI.
6. **Comparador A/B:** reutilizar el formulario, copiar A a B inicialmente, mostrar ambas probabilidades, diferencia en puntos porcentuales, cambio de clase, aportes y advertencias de coherencia. No etiquetarlo como intervención causal.
7. **Pulido y entrega:** accesibilidad básica, diseño adaptable a móvil, estados vacíos, errores 422/503/red, pruebas de componentes e integración, build de producción y revisión con el usuario.

## 5. Estados y reglas de presentación

- `422`: presentar el campo y mensaje de validación sin perder los valores ya escritos. `503`: diferenciar falta de CSV de falta de modelo; consultar `health` para orientar el mensaje. Errores de red y timeout requieren reintento visible.
- La probabilidad `frost_probability` está entre 0 y 1; mostrar porcentaje solo como formato. `frost_class` es 0/1 y el umbral permanece 0,5. `emission_date` es la fecha de entrada; `target_date` la siguiente.
- Las barras de contribución usan `contribution_log_odds`; **no** deben rotularse como porcentaje de probabilidad. La diferencia A/B ya viene expresada en puntos porcentuales.
- Los reportes de 2025 citados en el README justifican la relevancia del problema, pero no son validación externa del modelo. No agregarlos a las métricas.
- Evitar textos de alerta oficial, predicción actual o funcionamiento en tiempo real. No mostrar datos de otra estación como si fueran IMATA.

## 6. Pruebas y aceptación del frontend

- Compilación TypeScript y build de producción sin errores.
- Cliente HTTP prueba métodos, rutas, cuerpos y tipos contra OpenAPI. Flujos con respuestas 200, 422, 503 y falla de red.
- La predicción manual y XAI envían las mismas 12 claves; el comparador A=B muestra delta 0 y B distinto muestra el delta devuelto, sin cálculo científico alternativo.
- La vista histórica usa fecha de emisión y muestra la fecha objetivo que devuelve la API; paginación y límites de observaciones funcionan.
- Etiquetas, unidades, textos de incertidumbre y limitaciones son legibles en escritorio y móvil; formularios se pueden operar con teclado.
- Prueba de integración local con Uvicorn en `127.0.0.1:8000`, CORS configurado y [smoke test XAI](../scripts/verification/smoke_xai_http.py) como referencia del backend. No ejecutar el notebook 07 ni alterar el `.joblib` para probar la UI.

## 7. Dependencias y decisiones pendientes

**No bloquean el desarrollo local:** el diseño visual, prioridad de vistas y hosting del frontend se concretarán con los requisitos que enviará el usuario. Tampoco es necesario volver a entrenar ni optimizar el modelo.

**Sí condicionan habilitar historia en un despliegue público:** decidir una forma autorizada de disponer del CSV SENAMHI en el servicio, comprobar disponibilidad y latencia de lectura, y configurar el origen CORS exacto. Si el CSV no está disponible, el frontend debe ofrecer las funciones manuales, métricas y XAI global, señalando que la historia está temporalmente indisponible. La validación externa con datos posteriores a junio de 2024 sigue pendiente y no bloquea la UI.

## 8. Entrega del compañero

Al terminar, registrar comandos de instalación y ejecución, variable de entorno, capturas o recorrido de cada flujo, pruebas realizadas, errores conocidos y cualquier divergencia respecto de OpenAPI. Mantener el frontend dentro de `frontend/`; no modificar datos, métricas, notebooks históricos, configuración congelada ni modelo oficial para facilitar la interfaz.
