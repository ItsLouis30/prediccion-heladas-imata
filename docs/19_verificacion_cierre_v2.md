# Verificación de cierre de Imata Multimodelo V2

**Fecha:** 29-11-2026. **Rama:** `experiment/imata-multimodel-v2`. No hubo reentrenamiento, ajuste de hiperparámetros, modificación de datos ni reapertura del test final.

## Integridad científica

Los SHA-256 actuales de `configs/experimento.json`, `data/raw/senamhi_estaciones.csv` y `models/logistica_imata_v1.joblib` coinciden con `reports/metrics/test_apertura.json`. El SHA-256 de `ridge_imata_v2_exp1.joblib` coincide con su propio JSON de metadatos. No se tocó `scripts/evaluar_test_final.py`; su discrepancia histórica de hash, ya auditada, permanece como límite de trazabilidad y no se corrigió artificialmente.

El clasificador oficial conserva su test único de 545 pares (balanced accuracy 0,878070; Brier 0,085563). Ridge conserva únicamente validación temporal pretest 2019–2022 (MAE media 1,2964 °C frente a 1,5401 °C de persistencia). La cobertura empírica media de intervalos fue 0,8955, con amplitud media 5,4573 °C y diferencias entre años; no representa garantía de cobertura futura. Ninguna de estas métricas se recalculó en esta fase.

## Pruebas ejecutadas

| Verificación | Resultado | Alcance |
|---|---:|---|
| `.venv\Scripts\python.exe -m unittest discover -s tests -v` | 11/11 | Características, separación temporal, XAI, contrato Ridge y OOF pretest. |
| `.venv\Scripts\python.exe -m unittest discover -s backend/tests -v` | 17/17 | HTTP V1 y V2 con FastAPI/TestClient, modelos reales, historia sintética pretest, fuga temporal y errores 422/503. |
| `npm run typecheck` y `npm run build` | Pasaron | Contratos TypeScript y build Vite. |
| `npm test -- --reporter=dot` | 34/34 | Incluye interpretación y pantalla V2. |
| `PW_CHANNEL=msedge; npm run test:e2e` | 14/14 | Siete flujos en escritorio y móvil contra Uvicorn real y CSV local. |
| `python -m scripts.verification.verificar_http_v2` | 9/9 HTTP 200 | Rutas históricas y no históricas con el CSV local; emisión únicamente 2022-08-15. |

En la sandbox administrada, `TestClient` se quedaba esperando al crear su portal/loopback. La misma suite pasó en segundos con acceso de loopback permitido; no se cambió FastAPI para resolver el entorno. La prueba larga del Laboratorio agotó intermitentemente el timeout estándar de 5 s durante la suite completa, aunque pasó aislada. Se amplió **solo su timeout de prueba** a 20 s; las 34 pruebas pasaron. No se alteró el comportamiento del frontend para ello. Los flujos Playwright inicialmente fallaron por selectores de prueba ambiguos o texto incorrecto; se corrigieron las aserciones y se repitió la suite completa con 14/14.

## Datos históricos y tiempos

El smoke HTTP verificó la presencia del CSV real, las respuestas de observaciones, predicción y explicación V1, la reconstrucción multimodelo V2, métricas guardadas y OOF. `reports/metrics/v2_http_smoke_pretest.json` guarda estados y tiempos de una ejecución local: observaciones **560,5 ms**, predicción histórica V1 **569,0 ms**, explicación histórica V1 **546,6 ms**, multimodelo V2 **605,0 ms** y OOF **21,3 ms**. Son mediciones puntuales; no representan percentiles ni latencia de Render. El lector vuelve a recorrer el CSV en cada petición histórica.

Las pruebas HTTP cubren parámetros fuera de rango, campos omitidos, estación no soportada, fecha fuera de cobertura, ausencia de artefacto/CSV, datos corruptos, horas duplicadas, paginación, integridad de salida y ausencia de ajuste durante inferencia. La pantalla V2 limpia el resultado al cambiar la fecha y muestra error del servidor sin inventar una salida. Si el CSV no está disponible en un despliegue, las consultas históricas responden 503 y las rutas manuales siguen accesibles.

## Pantalla y documentación

`/multimodelo` conserva la identidad visual del proyecto. Presenta dos salidas principales, intervalo empírico, concordancia o discrepancia, comparación con la mínima horaria observada y una explicación determinista basada en la respuesta V2. XAI y limitaciones se despliegan a petición; las métricas del test oficial y de validación Ridge están separadas. Las capturas verificadas son `reports/figures/v2_multimodelo_escritorio.png` y `reports/figures/v2_multimodelo_movil.png`.

Gemini permanece **sin implementar**. El diseño opcional y sus restricciones están en [18_propuesta_asistente_gemini.md](18_propuesta_asistente_gemini.md). La explicación determinista no depende de credenciales ni servicios externos.

## Diagnóstico de entrega

**Preparado para una demostración académica local de V2**, con el CSV verificado, FastAPI y frontend iniciados según el README. Para despliegue público con historia todavía hay que decidir cómo suministrar legalmente el CSV, medir latencia bajo carga real y confirmar zona horaria/latencia SENAMHI antes de cualquier interpretación operativa. La validación externa reciente de Ridge sigue pendiente. Ningún resultado de esta fase autoriza presentarlo como alerta oficial ni como pronóstico en tiempo real.
