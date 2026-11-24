# Pipeline definitivo exportado — regresión logística de Imata

El modelo seleccionado **antes del test** es [logistica_imata_v1.joblib](../models/logistica_imata_v1.joblib); sus [metadatos JSON](../models/logistica_imata_v1.json) registran versión 1.0.0, fechas y periodo de entrenamiento, fuente y hash, orden/unidades de X, umbral 0,5, versiones de bibliotecas, métricas de test y límites. `test_apertura.json` registra la primera apertura; el SHA-256 del `.joblib` coincide en ambos metadatos y fue verificado tras la ejecución.

## Qué se exportó

`Pipeline([SimpleImputer(strategy="median"), StandardScaler(), LogisticRegression(max_iter=1000, random_state=42)])`, ajustado desde cero con **2 715** pares cuyos objetivos son anteriores a 2023-01-01. El imputador y escalador se ajustaron solo con ese entrenamiento. La clase positiva equivale a mínima de TEMP **horaria observada** ≤0 °C en la fecha siguiente del CSV. `predict_proba` produce la probabilidad de clase 1; clase final = 1 cuando `p≥0,5`. No se guardó un modelo reentrenado con datos de test.

Orden exacto de las **12 características**, que debe respetar cualquier consumidor:

| Orden | Característica | Unidad |
|---:|---|---|
| 1 | `tmin_t` | °C |
| 2 | `tmax_t` | °C |
| 3 | `tmean_t` | °C |
| 4 | `rh_t` | % |
| 5 | `rain_t` | mm/día |
| 6 | `tmin_lag1` | °C |
| 7 | `tmin_lag2` | °C |
| 8 | `tmin_lag7` | °C |
| 9 | `tmin_mean3` | °C |
| 10 | `rh_lag1` | % |
| 11 | `day_sin` | adimensional |
| 12 | `day_cos` | adimensional |

El contrato de [inference.py](../src/heladas_imata/inference.py) exige una fila con ese orden, verifica los tres pasos y devuelve `(clase, probabilidad)` sin llamar a `fit`. Para calcular X desde observaciones horarias históricas, [inferir_historico.py](../scripts/inferir_historico.py) corta el CSV en la fecha de emisión antes de agregar y comprueba ≥20 TEMP de ese día; **no consulta la etiqueta futura ni reentrena**. Ejemplo reproducido:

```powershell
$env:IMATA_SOURCE_CSV='../investigacion_datasets_ods13/datos/senamhi_estaciones.csv'
.venv\Scripts\python.exe scripts/inferir_historico.py --fecha 2022-12-30
```

La salida histórica de comprobación fue clase 1 y probabilidad **0,5330675661** para la siguiente fecha del CSV. La fecha pertenece al periodo usado para entrenar el modelo definitivo: es una **prueba mecánica de carga e inferencia**, no una estimación de rendimiento ni una predicción actual.

## Verificaciones y futura API

El pipeline cargado contiene imputador, escalador y clasificador; cada transformación espera 12 entradas y la logística tiene coeficientes `(1, 12)`. La inferencia sobre un ejemplo histórico produjo una probabilidad en `[0,1]`. [verificar_final_guardado.py](../scripts/verificar_final_guardado.py) recalculó todas las métricas desde predicciones guardadas con error numérico máximo 1,11×10⁻¹⁶, sin leer de nuevo el test. Las seis pruebas unitarias pasaron.

El backend FastAPI futuro puede consumir una **matriz tabular con nombres y orden exactos**, cargar el `.joblib` una vez y llamar a `predict_features`; también deberá verificar estación IMATA, fecha, cobertura de `t`, versión y procedencia de datos. La cobertura de `t+1` no puede exigirse para inferencia, pues solo se conoce después. El desarrollo de endpoints pertenece a la fase 3 y no se realizó aquí. Mientras no se confirmen zona horaria y latencia de SENAMHI, el ámbito es **retrospectivo**, sin alerta meteorológica oficial ni uso en tiempo real.

`.gitignore` permite incluir en Git únicamente este `.joblib` y su JSON de metadatos; otros modelos y el CSV original permanecen ignorados. Al distribuirlo, conservar los metadatos, versiones compatibles y la verificación de fuente/licencia. No se guardaron credenciales.
