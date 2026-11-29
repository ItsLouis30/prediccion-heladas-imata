# Fase de consolidación arquitectónica — Imata Multimodelo V2

## Propósito y límites

V2 es una sola aplicación con dos salidas científicas: probabilidad de helada mediante la regresión logística oficial y temperatura mínima mediante Ridge experimental. Esta fase reorganiza artefactos de inferencia y componentes compartidos. No modifica parámetros, datos, predicciones, métricas ni el test histórico. Ridge conserva su denominación **experimental**: sus métricas proceden de validación pretest, sin test final independiente.

## Inventario de artefactos de inferencia

| Modelo | Ruta actual de pipeline y metadatos | SHA-256 antes y después |
|---|---|---|
| Logística oficial V1 | `models/logistica_imata_v1.joblib` y `.json` | `9ef78ae332a20eb7a0507261b77054dc8a2c10a33ed463e8268c41c14b7e086f` |
| Ridge experimental V2 | `models/ridge_imata_v2_exp1.joblib` y `.json` | `e479256e3d0944aeed20b5dad80fb45b36cd4ccf39c2f6e1d9f1cd4c5a2cc54d` |

Los valores se contrastaron con el campo `model_sha256` del JSON logístico y `joblib_sha256` del JSON Ridge. Los archivos Ridge se **movieron**, no se volvieron a generar. Su contenido binario es idéntico al previo. El `.joblib` Ridge estaba excluido por `.gitignore` en su ubicación antigua y no estaba versionado; la nueva excepción de Git lo hace incorporable al repositorio. Sin incluir ese archivo en un futuro commit, un despliegue desde Git carecería de Ridge.

## Estructura definitiva

```text
models/
  logistica_imata_v1.joblib, logistica_imata_v1.json
  ridge_imata_v2_exp1.joblib, ridge_imata_v2_exp1.json
reports/
  metrics/                         # evaluación oficial y registros históricos
  experiments/multimodel_v2/       # folds, métricas, XAI, manifiestos y figuras pretest
backend/app/
  core.py                          # carga SHA-256 compartida; contratos de ambos modelos
  services.py, main.py             # servicios de inferencia y rutas V1/V2
frontend/src/features/multimodel/
  MultimodelResult.tsx             # presentación compartida de ambos modelos
  MultimodelPage.tsx               # pantalla heredada /multimodelo
```

`MultimodelResult` se reutiliza en consulta histórica, laboratorio, corridas y la vista heredada. Ambas cargas del backend comparten la verificación de existencia, JSON y SHA-256; cada servicio mantiene la validación de características y estructura propia. Los endpoints y contratos HTTP V1/V2 permanecen iguales. Un fallo de Ridge no invalida V1. El frontend no accede directamente a modelos ni a datos horarios.

Los manifiestos y resultados originales de `reports/experiments/` quedan intactos y siguen describiendo la fase en que se produjeron. El historial Git conserva la anterior ruta del JSON Ridge; su ubicación actual es `models/`. `scripts/experiments/build_ridge_artifact.py` queda como script de reproducción **no ejecutado** en esta fase: si se usa en otra investigación, escribe en `models/reproduccion/ridge_v2/`, ignorado por Git, y no sobrescribe el artefacto de inferencia. Esa reproducción requeriría protocolo propio y no sustituiría los resultados oficiales.

## Verificación y criterios de aceptación

1. Comprobar SHA-256 de ambos `.joblib` contra sus JSON y contra los valores anteriores de esta tabla.
2. Verificar que no quedan copias Ridge en la antigua carpeta `reports/experiments/multimodel_v2/models/`.
3. Ejecutar pruebas científicas, pruebas HTTP V1/V2, pruebas de interfaz, chequeo de tipos, compilación y flujos E2E.
4. Revisar `git diff --check` y confirmar que no cambian `data/`, `reports/metrics/`, parámetros, notebooks ni artefactos del test.
5. Comprobar que el `.joblib` Ridge está permitido por `.gitignore` y que Git lo incluye en el próximo cambio versionado.

## Fase incorporada al plan maestro

**Consolidación arquitectónica.** Centralizar los artefactos realmente usados en inferencia y sus metadatos en `models/`, mantener la evidencia experimental en `reports/experiments/`, verificar hashes antes y después, actualizar rutas y pruebas, compartir la carga verificada en el backend y la vista de resultados en el frontend, conservar V1 y los contratos V2, ejecutar todas las suites, y actualizar el README general al final. Esta fase no autoriza reentrenamiento, modificación de parámetros ni reapertura del test. La integración funcional de Ridge no modifica su condición de modelo experimental.

## Resultado de verificación (29-11-2026)

- SHA-256 de ambos `.joblib` idéntico antes y después; cada valor coincide con su JSON. El JSON Ridge movido conserva el digest original registrado en Git.
- `models/ridge_imata_v2_exp1.joblib` ya no está excluido por `.gitignore`. No quedan duplicados en la ruta antigua.
- Pruebas científicas: **12/12**. HTTP con TestClient y modelos reales: **20/20** y tres subpruebas. Frontend: **35/35** pruebas unitarias, chequeo de tipos y build aprobados. Playwright: **8/8** flujos en escritorio y móvil contra FastAPI real. Se restauraron las capturas que Playwright regeneró automáticamente para preservar la evidencia visual previa.
- `git diff --check` sin errores de whitespace. Sin cambios en `configs/`, `data/`, `reports/metrics/`, `src/heladas_imata/` ni `notebooks/`. No se ejecutó ningún script de entrenamiento ni de evaluación final.
- La llamada auténtica a Gemini permanece sin comprobar porque no hay clave configurada; está fuera del cambio arquitectónico.
