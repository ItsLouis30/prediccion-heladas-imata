# Verificación de la interfaz Imata V2 integrada — 29-11-2026

## Resultado

Se conservaron los dos pipelines exportados y los datos originales. Esta ejecución no invocó entrenamiento, evaluación final ni scripts que abran objetivos del test. Las pruebas de historia real y las cuatro corridas usaron fechas de 2019–2022. No se hizo merge ni despliegue.

| Verificación | Resultado |
|---|---|
| Pruebas científicas `pytest tests -q` | 11 aprobadas. |
| Pruebas HTTP `pytest backend/tests -q` | 20 aprobadas y 3 subpruebas; CSV sintético para historia. |
| Vitest `npm test` | 35 aprobadas, incluida limpieza de chat al cambiar de contexto. |
| TypeScript `npm run typecheck` | Aprobado. |
| Build `npm run build` | Aprobado. |
| Playwright con FastAPI real y CSV local | 8 flujos aprobados: cuatro flujos en escritorio y móvil. |

Playwright comprobó navegación de siete secciones, las dos salidas, intervalo, chat de respaldo, cuatro corridas pretest, consulta histórica, sincronía de número/deslizador y `prefers-reduced-motion`. En la revisión XAI posterior también se verificaron los gráficos completos de 12 y 21 contribuciones en escritorio y móvil; el comparador A/B se retiró del Laboratorio. Las capturas están en [`reports/figures/v2_final_ui/`](../reports/figures/v2_final_ui/). La paleta y la estructura visual existentes se conservaron.

En la primera ejecución de Playwright se encontró un **fallo real**: el valor escrito −7 °C se cuantizaba en el deslizador como −6,996 °C porque el percentil inferior no coincidía con el paso `0,01`. Se ajustaron solo los límites visuales de la rejilla del deslizador y se repitieron los flujos: 8/8 aprobados. El número enviado al modelo no se cambió por este ajuste. La primera ejecución de `TestClient` en el sandbox quedó detenida por la restricción ambiental de loopback; la suite pasó con acceso local compatible. Un chequeo TypeScript detectó que `getComputedStyle` no estaba declarado en el contexto de pruebas Node; se corrigió la referencia al `defaultView` del documento y el build volvió a pasar.

## Integridad científica

SHA-256 actuales cotejados con `reports/metrics/test_apertura.json`:

| Artefacto | Coincide con el registro |
|---|---|
| `configs/experimento.json` | Sí: `e9ef6757…06c5b5a39c7`. |
| `data/raw/senamhi_estaciones.csv` | Sí: `3d3e8a0a…15a950eab`. |
| `models/logistica_imata_v1.joblib` | Sí: `9ef78ae3…1c14b7e086f`. |
| Ridge `ridge_imata_v2_exp1.joblib` | Sí, coincide con su JSON: `e479256e…4cc54d`. |

`scripts/evaluar_test_final.py` mantiene **la discrepancia histórica ya auditada**: SHA actual `2b6ad4ae…4eda3c2d`, registro de apertura `3b2fbc05…319f7c5f`. No se modificó, ejecutó ni corrigió el registro. `git diff` no muestra cambios en configuración, CSV, modelos, métricas, notebooks ni paquete científico.

## Límites abiertos

- No hay `GEMINI_API_KEY` configurada: el chat y los informes se probaron con respaldo determinista y respuestas estructuradas simuladas. No se afirma que una solicitud auténtica a Gemini haya funcionado.
- Ridge conserva solo validación pretest y sus intervalos no garantizan cobertura futura. La zona horaria y latencia de publicación SENAMHI continúan sin confirmación operativa.
- Los límites de tasa y caché del asistente son por proceso. Un despliegue con múltiples trabajadores requeriría un control compartido y observabilidad de cuotas.
- Las cuatro corridas fueron elegidas por los tipos de temperatura indicados; no cubren todas las combinaciones de discrepancia entre los dos modelos. La pantalla conserva acceso a XAI y a la vista histórica para explorarlas sin alterar resultados.
