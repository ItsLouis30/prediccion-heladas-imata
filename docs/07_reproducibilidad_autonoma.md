# Reproducción autónoma del proyecto

El proyecto no necesita archivos de otras carpetas. Desde la raíz de `prediccion_heladas_imata/`, el recorrido seguro es:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m pip install -e .
python scripts/reproducir_pipeline.py
```

## Qué hace

1. Descarga la versión oficial auditada de SENAMHI en `data/raw/senamhi_estaciones.csv` o verifica la copia existente.
2. Ejecuta las seis pruebas de ingeniería de atributos y separación temporal.
3. Reconstruye los pares pretest y los cuatro folds cronológicos 2019–2022.
4. Comprueba las 24 métricas mediante el hash congelado de `configs/integridad.json`.
5. Entrena la regresión logística con los 2.715 ejemplos elegibles de 2015–2022.
6. Guarda la reproducción en `models/reproduccion/` y compara sus parámetros con el modelo definitivo.
7. Verifica el `.joblib` definitivo y las métricas finales ya guardadas, sin leer nuevamente las etiquetas del test.

El orquestador no ejecuta `notebooks/07_evaluacion_final_PENDIENTE.ipynb`, no llama a `scripts/evaluar_test_final.py` y no reemplaza `models/logistica_imata_v1.joblib`. La primera evaluación final sigue siendo un evento irreversible documentado.

## Archivos y trazabilidad

| Etapa | Entrada | Código | Salida principal |
|---|---|---|---|
| Adquisición | Repositorio institucional SENAMHI | `scripts/data/descargar_datos.py` | `data/raw/senamhi_estaciones.csv` y manifiesto |
| Preparación | CSV horario | `src/heladas_imata/data.py`, `features.py` | Pares diarios en memoria, 12 X e `y` futura |
| Validación | Pares con objetivo anterior a 2023 | `scripts/training/reproducir_validacion.py` | `reports/metrics/validacion_por_fold.csv` y figuras |
| Entrenamiento reproducido | 2.715 pares 2015–2022 | `scripts/training/reproducir_modelo.py` | `models/reproduccion/` |
| Modelo definitivo | Artefacto ya evaluado | `scripts/verification/verificar_final_guardado.py` | Comprobación de hash, contrato y métricas guardadas |

El CSV grande y `models/reproduccion/` se ignoran en Git. Pueden reconstruirse con los scripts. El pipeline definitivo pequeño y sus metadatos sí están versionados. La licencia del dataset es Open Data Commons Attribution según la ficha de SENAMHI; la atribución y URLs se guardan en el manifiesto.
