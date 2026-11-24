# Predicción retrospectiva de heladas meteorológicas en Imata

Proyecto final de Sistemas Inteligentes, Ingeniería de Sistemas, UNMSM. **Nombre académico provisional:** Sistema de predicción retrospectiva de heladas meteorológicas mediante aprendizaje supervisado en la estación Imata, Arequipa, Perú.

## Problema, objetivos y ODS 13

**Pregunta:** dadas observaciones horarias SENAMHI disponibles hasta la fecha `t` del CSV, ¿habrá al menos una temperatura horaria válida ≤0 °C en la fecha siguiente? La tarea es clasificación binaria. El objetivo general es comparar métodos supervisados tradicionales contra referencias simples con validación temporal. Objetivos específicos: auditar cobertura, construir exactamente 12 características anteriores al objetivo, reproducir cuatro folds, evaluar ambas clases y documentar límites de la etiqueta. Aporta conocimiento para la preparación ante frío en la sierra peruana (ODS 13); **no predice daños agrícolas ni constituye alerta oficial**.

## Estado de las fases

Las **fases 1–3 están completadas**: notebooks, validación 2019–2022, entrenamiento definitivo en 2 715 pares, **primera y única evaluación** de 545 pares elegibles con objetivos 2023-01-01 a 2024-06-30, y API FastAPI retrospectiva. La apertura irreversible está registrada en [test_apertura.json](reports/metrics/test_apertura.json); el evaluador bloquea nuevas corridas. La regresión logística seleccionada antes del test se exportó con metadatos. El frontend React/TypeScript sigue pendiente. La API no es una alerta operativa.

## Fuente y condiciones de uso

Fuente: [SENAMHI, variables meteorológicas horarias GBON/RBON](https://www.datosabiertos.gob.pe/dataset/variables-meteorologicas-de-las-estaciones-autom%C3%A1ticas-de-intercambio-internacional-servicio), estación IMATA. El CSV existente se consultó desde la investigación previa mediante `IMATA_SOURCE_CSV`, sin copiarlo ni modificarlo. Por defecto el proyecto busca `data/raw/senamhi_estaciones.csv`; quien clone el repositorio debe obtenerlo desde la fuente oficial o definir `IMATA_SOURCE_CSV` con una ruta propia, **sin cambiar fechas ni parámetros**. No se publica el CSV ni se da por comprobado aquí el permiso de redistribuir esa copia concreta; verificar ficha/licencia y atribución antes de añadir datos a un repositorio público. No hay datos sensibles ni credenciales en este proyecto.

## Metodología docente y decisiones locales

El análisis íntegro de las diez fases y las referencias a páginas está en [docs/01_analisis_ciclo_vida_profesora.md](docs/01_analisis_ciclo_vida_profesora.md). La división aleatoria ilustrativa del PDF se adapta a fechas futuras: entrenamiento creciente y cuatro validaciones anuales. El modelo y sus hiperparámetros ya estaban congelados en la investigación previa, por lo que no se hace búsqueda adicional. La definición completa de X, y, elegibilidad y límites está en `docs/` y en los cinco informes previos de `../proyecto_final_heladas_imata/`.

## Arquitectura

- `src/heladas_imata/`: lectura pretest, ingeniería única de atributos, construcción final controlada, modelos, evaluación, interpretación e inferencia.
- `configs/experimento.json`: parámetros congelados; las 12 X se fijan en `src/heladas_imata/config.py`.
- `notebooks/`: recorrido académico por fases; el notebook 07 contiene la ejecución final y sus salidas reales. Conserva `PENDIENTE` en el nombre por trazabilidad histórica.
- `scripts/`: reproducción de validación, apertura única de test, verificación de métricas guardadas e inferencia histórica.
- `reports/metrics/` y `reports/figures/`: resultados y gráficos de validación y test.
- `data/`: datos locales ignorados por Git; `models/`: el pipeline definitivo y su JSON están permitidos explícitamente en `.gitignore` por su tamaño pequeño, mientras que otros modelos permanecen ignorados.
- `backend/`: API FastAPI implementada, documentada en [docs/06_backend_api.md](docs/06_backend_api.md). `frontend/`: React/TypeScript pendiente.

## Instalación y ejecución

Usar Python 3.12 y un entorno virtual. En el directorio del proyecto:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m pip install -e .
python -m ipykernel install --prefix .venv --name heladas-imata --display-name "Python (heladas Imata)"
# Si ya existe una copia del CSV en el workspace, apuntar a ella sin copiarla:
$env:IMATA_SOURCE_CSV='../investigacion_datasets_ods13/datos/senamhi_estaciones.csv'
python -m unittest discover -s tests -v
python scripts/reproducir_validacion.py
python scripts/comparar_piloto.py
python scripts/verificar_final_guardado.py
python scripts/inferir_historico.py --fecha 2022-12-30
jupyter lab
```

El script de comparación requiere los resultados del piloto original en el workspace; la reproducción principal solo requiere el CSV SENAMHI en la ruta configurada. Los notebooks **01 a 06 y 08** siguen siendo recorridos pretest; el **07 ya se ejecutó una vez y no debe repetirse**. Sus resultados y figuras están guardados para lectura. Desde `notebooks/`, la ruta del proyecto se resuelve en la primera celda.

Los notebooks usan el kernel `heladas-imata`. El script `scripts/verificar_notebooks.py` comprueba también las celdas pretest sin kernel. Los resultados de la verificación final mediante Jupyter se documentan en `docs/03_verificacion_notebooks.md`.

## Resultados de validación reproducidos

Se obtuvieron **24 filas** (seis métodos × cuatro años), iguales a las métricas del piloto con diferencia máxima 0 dentro de tolerancia `1e-10`. Regresión logística: balanced accuracy media **0,847681**; persistencia **0,788100**. Logística superó persistencia en los cuatro folds. Brier medio logística **0,074005**; climatología mensual **0,104201**. Ver `reports/metrics/validacion_por_fold.csv` y `validacion_resumen.json`. La selección de logística se fijó antes de abrir el test.

## Resultados finales y modelo

En **545** pares test elegibles (380 positivos, 165 negativos), la logística obtuvo balanced accuracy **0,878070** frente a **0,829187** de persistencia; Brier **0,085563** frente a **0,143768** de climatología mensual. Su matriz de confusión fue TN=143, FP=22, FN=42, TP=338. Los otros métodos, cobertura, análisis secundarios, gráficos y límites se detallan en [evaluación final](docs/04_evaluacion_final.md) y [test_final.csv](reports/metrics/test_final.csv). El [modelo definitivo](docs/05_modelo_definitivo.md) es un `Pipeline` de imputación, escalado y regresión logística exportado en `models/logistica_imata_v1.joblib` con JSON de metadatos. `scripts/verificar_final_guardado.py` reproduce las seis métricas desde predicciones guardadas **sin reabrir el test**.

## Limitaciones y trabajo futuro

La etiqueta usa el mínimo de **lecturas horarias**, no el mínimo continuo. El corte de ≥20 horas excluye días con mala cobertura; 2016 tiene una interrupción extensa y dos fechas objetivo del test quedaron excluidas. La ficha consultada no confirma zona horaria ni latencia de cada observación. Por ello el horizonte se formula como **siguiente fecha del CSV**, sin capacidad operativa demostrada. No generalizar automáticamente a otras estaciones. En mayo–septiembre del test solo hubo dos casos negativos, lo que limita la lectura de la balanced accuracy estacional. Frontend, monitoreo y ampliación espacial son fases posteriores.

## Backend retrospectivo

La API carga el `.joblib` existente y sirve inferencias por características o fecha histórica, observaciones reales cuando se configura el CSV, métricas finales guardadas y explicaciones lineales. No reentrena ni reevalúa el test. Para iniciarla desde la raíz: `python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload`; OpenAPI: `http://127.0.0.1:8000/docs`. Instalar primero `backend/requirements.txt` y el paquete local (`pip install -e .`). Configurar `IMATA_SOURCE_CSV` para las rutas históricas y `IMATA_CORS_ORIGINS` para React. Instrucciones completas en [backend/README.md](backend/README.md); **10/10 pruebas HTTP** pasaron con datos sintéticos para historia y el modelo real.

## Preparación para GitHub

El código y la documentación están organizados para inicializar Git más adelante. Revisar antes de publicar: licencia/atribución de SENAMHI, ausencia del CSV original, inclusión intencional de `logistica_imata_v1.joblib` y su JSON, ausencia de rutas privadas y coherencia del entorno reproducido. Este proceso **no inicializó Git ni subió archivos**.
