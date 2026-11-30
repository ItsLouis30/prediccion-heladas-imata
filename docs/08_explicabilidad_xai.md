# Explicabilidad exacta del modelo Imata

La API explica el pipeline definitivo ya entrenado; no ajusta modelos ni consulta etiquetas del test. `SimpleImputer(median)` sustituye ausentes, `StandardScaler` calcula `zᵢ = (xᵢ imputado − mediaᵢ) / escalaᵢ`, y la logística calcula `logit = intercepto + Σ coeficienteᵢ × zᵢ`. La probabilidad es `sigmoid(logit)` y la clase usa el umbral 0,5. La reconstrucción local se compara con `predict_proba` con tolerancia absoluta `1e-12`.

## Explicación global

`GET /api/v1/explain/global` devuelve 12 características ordenadas por magnitud del coeficiente estandarizado, con descripción, unidad, mediana de imputación, media y escala aprendidas, dirección y `exp(coeficiente)` como odds ratio por una desviación estándar del entrenamiento. Son asociaciones condicionales del modelo sobre log-odds, no efectos causales ni porcentajes universales de importancia. El intercepto no equivale necesariamente a la frecuencia observada de heladas.

## Explicación local

`POST /api/v1/explain/features` recibe las mismas 12 claves obligatorias que `/predict/features`; se admite `null` para un valor ausente que imputa el pipeline. La respuesta añade valor original, valor usado, indicador de imputación, valor estandarizado, coeficiente, aporte al logit y dirección. También muestra intercepto, logit, probabilidad reconstruida, probabilidad del pipeline, diferencia numérica y principales aportes positivos y negativos. Los aportes no son cambios directos de probabilidad.

Ejemplo JSON:

```json
{"tmin_t":-3,"tmax_t":8,"tmean_t":1,"rh_t":65,"rain_t":0,"tmin_lag1":-2,"tmin_lag2":-1,"tmin_lag7":null,"tmin_mean3":-2,"rh_lag1":70,"day_sin":0.5,"day_cos":-0.8}
```

Ejemplo PowerShell con el servicio iniciado:

```powershell
$body = '{"tmin_t":-3,"tmax_t":8,"tmean_t":1,"rh_t":65,"rain_t":0,"tmin_lag1":-2,"tmin_lag2":-1,"tmin_lag7":null,"tmin_mean3":-2,"rh_lag1":70,"day_sin":0.5,"day_cos":-0.8}'
Invoke-RestMethod -Uri http://localhost:8000/api/v1/explain/features -Method Post -ContentType application/json -Body $body
Invoke-RestMethod -Uri http://localhost:8000/api/v1/explain/global
```

`POST /api/v1/explain/historical` recibe `{"station":"IMATA","emission_date":"2022-12-30"}` y reutiliza solo observaciones hasta la fecha de emisión. Requiere el CSV local y no lee la etiqueta siguiente.

## Escenarios

`POST /api/v1/explain/scenarios` recibe `{"original":{...12 variables...},"modified":{...12 variables...}}`. Devuelve ambas explicaciones, diferencia en puntos porcentuales, cambio de cada aporte al logit y si cambió la clase. Ejemplo: usar el JSON anterior como `original` y como `modified` cambiar solo `tmin_t` a `-1`. La API advierte si mínima, media y máxima son incoherentes, si seno/coseno no forman aproximadamente un ciclo, o si una entrada queda a más de cuatro escalas del entrenamiento. Esta señal no verifica rangos históricos exactos, ausentes en los metadatos.

## React y límites

React muestra coeficientes globales, barras divergentes de aportes locales, imputaciones y reconstrucciones exactas. En V2 son visibles las 12 contribuciones logísticas en log-odds y las 21 de Ridge en °C; las tablas permanecen expandibles. El endpoint A/B se conserva por compatibilidad, pero el comparador se retiró del Laboratorio. No presentar escenarios como intervenciones causales, garantías de helada o alertas oficiales. La aplicación es retrospectiva para Imata; zona horaria y latencia SENAMHI no confirmadas. Entradas manuales pueden ser físicamente incoherentes aunque cada campo sea válido.
