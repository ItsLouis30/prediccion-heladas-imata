# Integración experimental multimodelo V2

Estado: experimental, sin sustitución del modelo oficial y sin reapertura del test 2023-01-01–2024-06-30.

## Componentes

- **Clasificación oficial:** regresión logística, 12 características, umbral 0,5 y artefacto `models/logistica_imata_v1.joblib`.
- **Regresión experimental:** Ridge (`ridge_imata_v2_exp1.joblib`), 21 características (las 12 oficiales más nueve agregadas), ajuste exclusivamente con ejemplos pretest 2015–2022.
- **Intervalo:** `predicción ± q90` con `q90` residual temporal de la calibración de 2022. Es un intervalo empírico; no se presenta como split conformal ni tiene cobertura nominal garantizada bajo dependencia temporal.
- **XAI:** contribuciones Ridge en °C reconstruidas numéricamente y explicación logística en log-odds. Ninguna contribución es causal.

## API experimental

Las rutas V1 permanecen sin cambios. Las rutas V2 son:

| Método | Ruta | Uso |
|---|---|---|
| POST | `/api/v2/multimodel/features` | Entrada manual de las 21 características; reservada a experimentación porque esas características agregadas deben calcularse correctamente desde lecturas históricas. |
| POST | `/api/v2/multimodel/historical` | Reconstruye características para una fecha de IMATA y muestra ambas salidas; la observación t+1 solo se incluye como comparación histórica. |
| GET | `/api/v2/multimodel/oof?offset=0&limit=50` | Consulta filas OOF pretest guardadas, sin acceder al test final. |

Si el artefacto Ridge falta o su SHA/orden de columnas no coincide, las rutas V2 responden 503 y el modelo oficial continúa disponible.

## Cliente web experimental

La ruta `/multimodelo` es una pantalla separada: consulta una fecha histórica y visualiza el intervalo, la probabilidad logística, la observación disponible y una tabla pequeña de OOF. No emite alertas, no lee el modelo en el navegador y no cambia el formulario V1.

## Limitaciones pendientes

1. No existe validación externa independiente posterior a junio de 2024 compatible con IMATA.
2. La latencia y zona horaria del producto SENAMHI no están confirmadas para operación en tiempo real.
3. El intervalo es descriptivo y debe recalibrarse si se dispone de una evaluación externa.
4. La integración multimodelo no combina probabilidades ni fuerza concordancia: reporta explícitamente los cuatro estados de acuerdo/discrepancia.

## Reproducibilidad

`scripts/experiments/build_ridge_artifact.py` reconstruye el pipeline Ridge y sus metadatos desde los datos pretest. Los CSV OOF y los informes de validación permanecen bajo `reports/experiments/multimodel_v2/`. Antes de cualquier integración definitiva deben revisarse hashes, ejecutar las pruebas científicas y mantener el test histórico cerrado.
