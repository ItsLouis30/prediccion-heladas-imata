# Predicción de heladas meteorológicas en Imata

Proyecto final de Sistemas Inteligentes, Ingeniería de Sistemas, UNMSM. Sistema de Machine Learning supervisado tradicional para estimar la probabilidad de helada meteorológica y, con Ridge experimental, la temperatura mínima horaria de la siguiente fecha de observación de la estación Imata, Arequipa, Perú. Reúne datos verificables, notebooks, validación temporal, modelos exportados, pruebas, API FastAPI y cliente React/TypeScript. La clasificación oficial y la regresión V2 conservan estados de evaluación distintos.

## Problema, objetivos y ODS 13

**Pregunta:** dadas observaciones horarias SENAMHI hasta la fecha `t` del CSV, ¿se observará una temperatura horaria ≤0 °C en `t+1`? La etiqueta `y` vale 1 si el mínimo de temperaturas horarias observadas en `t+1` es ≤0 °C y 0 en otro caso. Se exigen fechas consecutivas con al menos 20 temperaturas válidas en ambos días. Las 12 entradas `X` combinan temperatura, humedad y precipitación de `t`, rezagos anteriores y componentes cíclicas del día del año; su orden está fijado en [config.py](src/heladas_imata/config.py). La salida es una probabilidad y una clase al umbral 0,5. El estudio aporta evidencia para comprender condiciones de frío en la sierra peruana, en relación con el ODS 13.

**Importancia del problema:** el monitoreo oficial de SENAMHI, difundido por el INEI, informó **22 días con heladas en Imata en abril de 2025** ([nota del INEI](https://www.gob.pe/institucion/inei/noticias/1175737-tacna-puno-y-arequipa-registraron-mas-dias-con-heladas-en-abril-de-2025)) y **28 días en septiembre de 2025**, con una mínima mensual de **−13,4 °C** ([informe de Estadísticas Ambientales, cuadro 35](https://www.inei.gob.pe/media/MenuRecursivo/boletines/informe-tecnico_estadisticas-ambientales_oct2025.pdf)). Son evidencia de que las heladas siguen siendo frecuentes en la estación y motivan estudiar su anticipación. **No validan las predicciones del modelo en 2025**: los recuentos mensuales no contienen las 12 entradas anteriores a cada día ni garantizan la misma etiqueta basada en lecturas horarias.

## Estado de las fases

Están completados la investigación de datos, los notebooks 01–08, cuatro folds de validación 2019–2022, el entrenamiento definitivo en **2 715** pares de 2015–2022, la **evaluación única** de **545** pares elegibles con objetivo entre 2023-01-01 y 2024-06-30, la exportación del modelo y la API FastAPI con explicabilidad XAI. La **fase 8** también se investigó posteriormente, de forma aislada y solo con datos anteriores a 2023; no produjo una mejora material y no reemplazó el modelo oficial. La apertura irreversible está en [test_apertura.json](reports/metrics/test_apertura.json); no debe repetirse. La validación externa posterior a junio de 2024 sigue pendiente por falta de una serie horaria compatible verificada. La interfaz integra la clasificación oficial y Ridge experimental en las consultas, el laboratorio, las corridas y las explicaciones; [la guía de integración V2](docs/20_integracion_final_multimodelo.md) distingue sus niveles de evidencia.

## Fuente y condiciones de uso

Fuente: [SENAMHI, variables meteorológicas horarias GBON/RBON](https://www.datosabiertos.gob.pe/dataset/variables-meteorologicas-de-las-estaciones-autom%C3%A1ticas-de-intercambio-internacional-servicio), estación IMATA, licencia Open Data Commons Attribution según la ficha oficial. `scripts/data/descargar_datos.py` obtiene la versión auditada desde el repositorio institucional, verifica tamaño, MD5 y SHA-256 y la guarda en `data/raw/senamhi_estaciones.csv`. El CSV de 50,47 MB permanece fuera de Git; el código, sus hashes y el procedimiento de descarga sí forman parte del proyecto. No hay datos sensibles ni credenciales.

## Ciclo de vida de Machine Learning

El proyecto sigue las diez fases del material de la profesora, documentadas con referencias a páginas en [el análisis docente](docs/01_analisis_ciclo_vida_profesora.md). El PDF está en `docs/referencias/`. La tabla distingue lo realizado de lo planificado:

| Fase docente | Aplicación y evidencia en Imata |
|---|---|
| 1. Definición del problema | Clasificación binaria de la mínima horaria observada en `t+1`; horizonte, 12 entradas y métricas establecidos antes del test. Notebook 01. |
| 2. Recolección | Fuente oficial SENAMHI GBON/RBON, estación IMATA; CSV, manifiesto y hashes de integridad. Notebook 02. |
| 3. Preparación | Auditoría de cobertura y nulos; agregación horaria a día civil, continuidad calendario, rezagos, elegibilidad ≥20 horas; imputación y escalado aprendidos solo con entrenamiento. Notebook 03. |
| 4. División | Entrenamiento creciente y validaciones con objetivos en 2019, 2020, 2021 y 2022; test posterior reservado hasta su apertura única. Notebook 04. Se evita una partición aleatoria por la dependencia temporal. |
| 5. Selección de modelos | Regresión logística, árbol y Random Forest frente a persistencia, mayoría y climatología mensual. Notebook 05. |
| 6. Entrenamiento | Pipelines ajustados dentro de cada fold; configuración y semilla 42 congeladas. Tras seleccionar logística en validación, entrenamiento definitivo con 2 715 pares de 2015–2022. Notebooks 05–06 y scripts de `scripts/training/`. |
| 7. Evaluación | Cuatro folds cronológicos; balanced accuracy primaria, recall, especificidad, F1 de ambas clases, matriz de confusión y Brier. Test independiente evaluado una vez, registrado en el notebook 07 y [docs/04_evaluacion_final.md](docs/04_evaluacion_final.md). |
| 8. Optimización de hiperparámetros | **Investigación experimental completada:** 20 configuraciones de regresión logística con validación temporal anidada usando solo datos pretest. La mejora fue marginal; se conserva el modelo oficial y el test histórico no se usó para seleccionar parámetros. Ver notebook 09 e [informe de fase 8](docs/11_optimizacion_hiperparametros.md). |
| 9. Implementación | Pipelines `.joblib` con metadatos, inferencia, API FastAPI versionada con XAI y cliente React/TypeScript multimodelo. Ridge V2 permanece experimental en términos de validación científica. |
| 10. Mantenimiento | Hashes, pruebas, scripts de reproducción y límites de uso documentados. El monitoreo con datos nuevos y cualquier reentrenamiento requieren una fuente reciente compatible y un protocolo nuevo; aún no son un servicio operativo. |

La configuración exacta está en [experimento.json](configs/experimento.json). El `SimpleImputer` usa la mediana; `StandardScaler` se aplica a la logística. El árbol usa profundidad máxima 4 y mínimo 30 ejemplos por hoja; Random Forest usa 200 árboles y mínimo 10 por hoja. Los tres métodos usan la semilla 42. El umbral de decisión es 0,5. No se usaron SMOTE, Deep Learning ni redes neuronales.

### División temporal: entrenamiento, validación y test

**No se aplicó un 80/20 aleatorio.** Se separó por **fecha objetivo** para que ninguna etiqueta futura entrara en un ajuste anterior. Los **2 715 pares elegibles de 2015–2022** formaron el conjunto pretest; dentro de él se hicieron cuatro validaciones de entrenamiento creciente. Después de elegir la regresión logística, se entrenó desde cero con los 2 715 pares. El test reservado aportó **545 pares elegibles con objetivo entre 2023-01-01 y 2024-06-30**; dos de 547 fechas objetivo posibles quedaron fuera por cobertura horaria insuficiente. En el total elegible de 3 260 pares, esto equivale aproximadamente a **83,3 % entrenamiento y 16,7 % test**, porcentajes resultantes del corte cronológico, no de una cuota prefijada.

| Fold de validación | Entrenamiento: años anteriores | Pares de entrenamiento | Pares de validación del año |
|---|---|---:|---:|
| 2019 | 2015–2018 | 1 304 | 331 |
| 2020 | 2015–2019 | 1 635 | 360 |
| 2021 | 2015–2020 | 1 995 | 356 |
| 2022 | 2015–2021 | 2 351 | 364 |

Los pares de validación son **parte de los 2 715 pretest**, no un tercer conjunto adicional que deba sumarse. Cada fold ajustó su propio imputador y modelo solo con los años anteriores; el test se abrió una única vez tras fijar el método. Los conteos por año están en [validacion_resumen.json](reports/metrics/validacion_resumen.json), y las exclusiones del test en [docs/04_evaluacion_final.md](docs/04_evaluacion_final.md).

## Arquitectura

- `src/heladas_imata/`: paquete científico único para lectura, agregación diaria, características, modelos, evaluación, inferencia y descomposición XAI.
- `configs/experimento.json`: parámetros congelados; las 12 X se fijan en `src/heladas_imata/config.py`.
- `notebooks/`: recorrido académico por fases; el notebook 07 contiene la ejecución final y sus salidas reales. Conserva `PENDIENTE` en el nombre por trazabilidad histórica.
- `scripts/data/`: descarga y verificación de la fuente. `scripts/training/`: reproducción de validación y entrenamiento.
- `scripts/verification/`: comprobación de métricas congeladas, modelo guardado y smoke test HTTP XAI. `scripts/notebooks/`: creación y verificaciones de notebooks y kernel.
- `scripts/reproducir_pipeline.py`: punto de entrada para la reproducción segura. Los scripts históricos de la apertura única del test y `inferir_historico.py` permanecen en `scripts/` por trazabilidad.
- `reports/metrics/` y `reports/figures/`: resultados y gráficos de validación y test.
- `data/`: instrucciones, descargador y manifiesto; el CSV local se ignora por tamaño. `models/`: los **dos pipelines usados en inferencia** y sus metadatos versionables; reproducciones locales separadas. Ridge conserva su estado científico experimental.
- `backend/app/`: carga única de los modelos con verificación SHA-256, servicios, contratos Pydantic, asistente explicativo opcional y rutas FastAPI. `backend/tests/`: pruebas HTTP. `frontend/`: cliente React/TypeScript multimodelo con ocho secciones, pestaña académica Dataset y ruta V2 heredada.

La API reutiliza cada pipeline para su predicción y XAI. Ambos servicios comparten la verificación de existencia, metadatos y SHA-256; después validan por separado las 12 o 21 entradas y componentes del pipeline. El frontend reutiliza `MultimodelResult` en consulta histórica, laboratorio, corridas y ruta heredada. La [consolidación arquitectónica V2](docs/22_consolidacion_arquitectonica_v2.md) registra los hashes antes y después del traslado y la estructura definitiva. La guía de [explicabilidad](docs/08_explicabilidad_xai.md) explica la reconstrucción exacta del logit y sus límites; la [verificación HTTP real](docs/09_verificacion_integracion_xai.md) registra solicitudes a Uvicorn.

### Interfaz multimodelo y asistente

La navegación ofrece Inicio, Predicción histórica, Laboratorio interactivo, Corridas experimentales, Explicabilidad, Evaluación, Dataset e Información. Dataset documenta la fuente oficial, sus 16 columnas, una muestra real pretest, calidad, EDA congelado, ingeniería de 12/21 características, objetivos y división temporal mediante un JSON ligero reproducible; nunca carga el CSV completo en el navegador. El inicio resume, con fuentes peruanas verificables, posibles efectos generales en salud, agricultura, ganadería y economía familiar sin atribuir daños concretos a Imata; las cuatro dimensiones ocupan una franja independiente bajo los dos bloques principales. En fechas históricas y simulaciones se muestran juntos la probabilidad y clase de helada de la logística, la mínima e intervalo de Ridge, concordancia, observaciones cuando existen y XAI en unidades separadas. Cada resultado incluye gráficos divergentes visibles con las 12 contribuciones logísticas y las 21 de Ridge, factores principales, reconstrucción matemática y tablas técnicas. Las tarjetas distinguen «Helada estimada», «No se estima helada» y las observaciones realmente registradas; la escala Ridge ubica 0 °C proporcionalmente dentro del rango −20 a +10 °C. El Laboratorio organiza las 21 entradas por temperatura, antecedentes, humedad, precipitación, fecha y variables avanzadas. Los sliders permanecen visibles: cuando una variable es nula muestran una referencia neutra sin convertirla en dato, hasta que el usuario interactúa. El botón «Simular predicción» conserva el bloqueo del formulario vacío y muestra cuántas variables utilizará o imputará cada modelo. La comparación A/B fue retirada de la interfaz. Las cuatro corridas pretest cubren mínima muy baja, ligeramente bajo cero, exactamente en el umbral y ausencia de helada.

El Asistente Imata muestra dos bloques: significado del resultado —con consecuencias generales integradas— y recomendaciones preventivas. Funciona con respaldo determinista; Gemini es opcional mediante `GEMINI_API_KEY` configurada solo en el backend o en un `.env` local ignorado por Git. El contexto incluye valores meteorológicos, probabilidad, temperatura, intervalo y aportes XAI reales, además de una base documental acotada de MINSA, INDECI, CENEPRED, MIDAGRI y SENAMHI. Las preguntas educativas seleccionan medidas pertinentes para familias, agricultura o animales. La interfaz identifica `Gemini` solo cuando el proveedor supera la validación; en los demás casos muestra `Asistente local`. El backend registra una causa segura de fallback y limita la espera externa a diez segundos. La [verificación real](docs/23_verificacion_real_gemini.md) confirma respuestas contextualizadas y degradación segura con `gemini-3.5-flash-lite`. Ver [el refinamiento ciudadano](docs/24_refinamiento_experiencia_ciudadana.md) y [arquitectura y seguridad](docs/20_integracion_final_multimodelo.md). Ninguna respuesta modifica las predicciones ni constituye alerta oficial.

## Instalación y ejecución

Usar Python 3.12 y un entorno virtual. En el directorio del proyecto:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m pip install -r backend/requirements.txt
python -m pip install -e .
python -m ipykernel install --prefix .venv --name heladas-imata --display-name "Python (heladas Imata)"
python scripts/data/descargar_datos.py
python -m unittest discover -s tests -v
python scripts/training/reproducir_validacion.py
python scripts/verification/comparar_piloto.py
python scripts/training/reproducir_modelo.py
python scripts/verification/verificar_final_guardado.py
python scripts/inferir_historico.py --fecha 2022-12-30
python -m unittest discover -s backend/tests -v
jupyter lab
```

Para ejecutar toda la reproducción segura con un solo comando después de instalar el entorno: `python scripts/reproducir_pipeline.py`. El detalle de entradas y salidas está en [docs/07_reproducibilidad_autonoma.md](docs/07_reproducibilidad_autonoma.md).

Ningún comando anterior lee otra carpeta del workspace. `comparar_piloto.py` verifica el hash de las 24 filas congeladas contra `configs/integridad.json`. `reproducir_modelo.py` entrena únicamente con 2015–2022, guarda una copia bajo `models/reproduccion/` y comprueba parámetros contra el modelo definitivo; no abre el test. Los notebooks **01 a 06 y 08** son recorridos pretest; el **07 ya se ejecutó una vez y no debe repetirse**. Sus resultados y figuras se conservan para lectura.

Los notebooks usan el kernel `heladas-imata`. El script `scripts/notebooks/verificar_notebooks.py` comprueba las celdas pretest sin kernel y excluye el 07. La verificación mediante Jupyter está en [docs/03_verificacion_notebooks.md](docs/03_verificacion_notebooks.md).

## Despliegue en Render

La raíz incluye [render.yaml](render.yaml), un Blueprint que crea `imata-v2-api` como servicio FastAPI y `imata-v2-web` como sitio estático Vite. Fija Python 3.12.4 y Node 22.23.5, conecta automáticamente la URL pública del backend con `VITE_API_BASE_URL`, configura el origen CORS exacto del frontend y mantiene `GEMINI_API_KEY` únicamente como secreto del backend.

El backend usa un recorte de despliegue versionado de aproximadamente 3 MB con solo las 83 253 filas de Imata. [preparar_render.py](scripts/data/preparar_render.py) verifica durante el build su SHA-256, manifiesto, columnas, estación, fechas y conteo sin depender de una descarga externa; el CSV nacional de 50,47 MB continúa fuera de Git. `/api/v1/readiness` exige ambos modelos y el recorte histórico antes de considerar listo el servicio. [verificar_render.py](scripts/verification/verificar_render.py) permite probar luego disponibilidad, CORS, consulta histórica y rutas SPA sin llamar a Gemini. El proceso completo, controles posteriores, diagnóstico y reversión están en [la guía de despliegue](docs/25_despliegue_render.md).

## Resultados de validación reproducidos

Se obtuvieron **24 filas** (seis métodos × cuatro años), iguales a las métricas del piloto con diferencia máxima 0 dentro de tolerancia `1e-10`. Regresión logística: balanced accuracy media **0,847681**; persistencia **0,788100**. Logística superó persistencia en los cuatro folds. Brier medio logística **0,074005**; climatología mensual **0,104201**. Ver `reports/metrics/validacion_por_fold.csv` y `validacion_resumen.json`. La selección de logística se fijó antes de abrir el test.

La fase 8 se realizó como experimento separado después de congelar la evaluación oficial: la selección anidada obtuvo balanced accuracy media **0,847748** frente a **0,847681** del procedimiento original en los mismos cuatro años externos, una diferencia de **+0,000067**. No alcanzó el criterio de mejora material fijado previamente. Sus resultados son de **validación pretest**, no un nuevo resultado de test; el [notebook 09](notebooks/09_optimizacion_hiperparametros.ipynb) y [docs/11_optimizacion_hiperparametros.md](docs/11_optimizacion_hiperparametros.md) contienen el protocolo y los límites.

## Resultados finales y modelo

En **545** pares test elegibles (380 positivos, 165 negativos), la logística obtuvo balanced accuracy **0,878070** frente a **0,829187** de persistencia; Brier **0,085563** frente a **0,143768** de climatología mensual. Su matriz de confusión fue TN=143, FP=22, FN=42, TP=338. Los otros métodos, cobertura, análisis secundarios, gráficos y límites se detallan en [evaluación final](docs/04_evaluacion_final.md) y [test_final.csv](reports/metrics/test_final.csv). El [modelo definitivo](docs/05_modelo_definitivo.md) es un `Pipeline` de imputación, escalado y regresión logística exportado en `models/logistica_imata_v1.joblib` con JSON de metadatos. `scripts/verification/verificar_final_guardado.py` reproduce las seis métricas desde predicciones guardadas **sin reabrir el test**.

## Funcionalidades de la API

El backend carga ambos `.joblib` desde `models/` una vez por proceso, comprueba sus SHA-256 y el orden de 12 o 21 variables, y utiliza `src/heladas_imata/` sin llamar a `fit()` durante la inferencia. Las rutas permanecen bajo `/api/v1` y `/api/v2`, con esquemas tipados en OpenAPI (`/docs`). Ridge se integró en la aplicación sin atribuirle un test final independiente.

| Método y ruta | Función | Entrada o requisito |
|---|---|---|
| `GET /health` | Estado del modelo y disponibilidad del CSV histórico | Ninguna |
| `GET /stations` | Metadatos y límites de IMATA | Ninguna |
| `GET /observations` | Lecturas horarias o resúmenes diarios paginados | `station`, `start_date`, `end_date`; opcionales `resolution`, `offset`, `limit`. Requiere CSV. |
| `POST /predict/features` | Clase y probabilidad desde 12 características | JSON `FeaturesIn` |
| `POST /predict/historical` | Predicción para fecha de emisión de Imata | `station`, `emission_date`. Requiere CSV. |
| `GET /model/metrics` y `GET /model/comparison` | Métricas finales guardadas y comparación de métodos | Ninguna; no recalculan el test |
| `GET /explain/global` | Coeficientes, odds ratios, unidades y escalado | Ninguna |
| `POST /explain/features` | Contribuciones locales exactas sobre log-odds | JSON `FeaturesIn`; `null` permite imputación |
| `POST /explain/historical` | Explicación local de fecha histórica | `station`, `emission_date`. Requiere CSV. |
| `POST /explain/scenarios` | Comparación descriptiva de entradas A/B | `original` y `modified`, ambos `FeaturesIn` |

`FeaturesIn` exige estas 12 claves: `tmin_t`, `tmax_t`, `tmean_t`, `rh_t`, `rain_t`, `tmin_lag1`, `tmin_lag2`, `tmin_lag7`, `tmin_mean3`, `rh_lag1`, `day_sin`, `day_cos`. El orden de las claves en JSON es libre; el backend las organiza según el contrato de [config.py](src/heladas_imata/config.py) antes de usar el modelo. Se admiten números finitos o `null`; humedad debe estar entre 0 y 100 %, precipitación no negativa y componentes seno/coseno entre −1 y 1. El backend devuelve errores HTTP 422 para entradas inválidas y 503 cuando falta un recurso requerido. Las unidades están en [metadatos del modelo](models/logistica_imata_v1.json).

Para iniciarlo desde la raíz:

```powershell
$env:IMATA_CORS_ORIGINS='http://localhost:5173'
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

Documentación interactiva: `http://127.0.0.1:8000/docs`. El origen CORS debe corresponder al frontend; `IMATA_SOURCE_CSV` es una sobreescritura opcional para pruebas. Las rutas de predicción manual, escenarios, métricas, explicación global y el OOF experimental funcionan sin el CSV; las consultas históricas y observaciones lo requieren. Ver [backend/README.md](backend/README.md), [docs/06_backend_api.md](docs/06_backend_api.md) y [docs/16_integracion_multimodelo_v2.md](docs/16_integracion_multimodelo_v2.md).

## Estado del frontend y módulo experimental

El frontend integra ambos modelos en la consulta histórica, el laboratorio de 21 entradas y cuatro corridas pretest. Cada resultado presenta probabilidad, mínima e intervalo, acuerdo o discrepancia y la descomposición XAI completa de ambos pipelines. Los gráficos son visibles por defecto; las tablas y reconstrucciones matemáticas son expandibles. La ruta `/multimodelo` sigue funcionando por compatibilidad, fuera de la navegación principal. La evaluación separa el **test final del clasificador** de los **cuatro folds pretest de Ridge**. Las consultas históricas requieren el CSV en el servidor; las simulaciones manuales no. `VITE_API_BASE_URL` se configura por entorno mediante `frontend/.env.example`.

## Verificación del proyecto

Tras la consolidación arquitectónica del 29-11-2026 pasaron **12/12 pruebas científicas**, **20/20 HTTP** más tres subpruebas, **36/36 unitarias del frontend**, typecheck, build y **8/8 flujos Playwright** en escritorio y móvil contra FastAPI real con el CSV local. Los hashes de ambos modelos son idénticos a los anteriores al traslado. Playwright regeneró las capturas, que se restauraron para conservar la evidencia previa en `reports/figures/v2_final_ui/`. Ver [registro de consolidación](docs/22_consolidacion_arquitectonica_v2.md) y [verificación integrada anterior](docs/21_verificacion_final_integrada.md). No se reabrió el test final.

## Asistente explicativo opcional

La explicación determinista y el chat contextual funcionan sin proveedor externo. Gemini está integrado como opción del backend, con JSON validado y respaldo determinista. Se comprobó una llamada real exitosa con Flash-Lite y se documentó el fallo observado con el 3.8 configurado en la [verificación auténtica](docs/23_verificacion_real_gemini.md). El chat envía preguntas recientes del usuario, no respuestas anteriores del asistente; su continuidad conversacional es limitada. Gemini no forma parte de las predicciones científicas.

## Limitaciones y trabajo futuro

La aplicación realiza **predicción retrospectiva** sobre la siguiente fecha del CSV; no es una alerta meteorológica oficial ni demuestra operación en tiempo real. La zona horaria y la latencia de publicación de SENAMHI siguen sin confirmarse. La etiqueta usa el mínimo de **lecturas horarias**, no el mínimo continuo; el corte de ≥20 horas excluye días con cobertura insuficiente. En 2016 existe una interrupción extensa y dos fechas objetivo del test fueron excluidas. En mayo–septiembre del test solo hubo dos casos negativos, lo que limita las conclusiones estacionales. No se predicen daños agrícolas ni se generaliza automáticamente a otras estaciones. Las comparaciones de escenarios XAI son descriptivas, no efectos causales. La [validación externa posterior a junio de 2024](docs/10_validacion_externa_2024_2026.md) quedó pendiente al no verificarse una serie horaria compatible; no hay métricas externas que presentar.

## Preparación para GitHub

El proyecto puede publicarse sin el CSV: el descargador y los hashes permiten reconstruir `data/raw/`. Deben conservarse la atribución ODC-By de SENAMHI, `logistica_imata_v1.joblib`, su JSON y `configs/integridad.json`. No hay rutas obligatorias hacia otras carpetas ni credenciales. Este proceso no realiza despliegues.
