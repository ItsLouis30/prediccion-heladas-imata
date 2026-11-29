# Verificación de integración V2

Fecha: 2026-11-28. Rama: `experiment/imata-multimodel-v2`.

## Resultados

- `tests/`: **11/11** pruebas científicas y de contrato experimental.
- Frontend: `npm run typecheck`, `npm run build` y **31/31** pruebas Vitest.
- `ridge_imata_v2_exp1.joblib`: SHA-256 coincide con sus metadatos; orden de 21 características validado.
- Reconstrucción XAI Ridge: diferencia numérica menor que `1e-10 °C`.
- OOF: 1.411 filas pretest accesibles; el contrato Pydantic acepta fechas hasta 2022 y no consulta el test.
- Invocación directa de `/api/v2/multimodel/features`: logística, Ridge, intervalo y estado de concordancia devueltos correctamente.

## Bloqueo HTTP del entorno

La suite `backend/tests/` usa `fastapi.testclient.TestClient`. En este entorno Windows administrado, AnyIO se bloquea al crear el portal de eventos y `socketpair` antes de ejecutar la primera aserción; el mismo bloqueo se reproduce con una aplicación mínima y también con la política Selector. No es un fallo de una ruta ni de una aserción. Uvicorn tampoco puede exponerse aquí porque las conexiones de loopback están restringidas. Debe repetirse en una máquina de desarrollo normal con:

```powershell
.venv\Scripts\python.exe -m unittest discover -s backend/tests -v
```

No se cambió el comportamiento funcional de la API para sortear este problema.

## Integridad oficial

Los hashes de `configs/experimento.json`, `models/logistica_imata_v1.joblib` y `data/raw/senamhi_estaciones.csv` coinciden con `reports/metrics/test_apertura.json`. El evaluador histórico mantiene la discrepancia previamente auditada: el SHA actual de `scripts/evaluar_test_final.py` es distinto del registrado. No se modificó ni se ejecutó el evaluador.
