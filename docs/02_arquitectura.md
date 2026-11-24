# Arquitectura y contratos previstos

> Esta arquitectura fue el plan de fase 1. La implementación FastAPI de fase 3 y sus rutas efectivas se describen en [06_backend_api.md](06_backend_api.md).

## Separación de responsabilidades

El paquete `src/heladas_imata/` contiene una sola implementación de carga pretest, agregación/atributos, modelos, métricas e interpretación. Los notebooks importan ese paquete y explican las etapas; `scripts/training/reproducir_validacion.py` ejecuta la validación sin depender de gráficos ni del estado previo de los notebooks. `configs/experimento.json` conserva la configuración congelada y `configs/integridad.json` fija hashes de fuente, validación y modelo. `reports/` contiene salidas reproducibles. El CSV se descarga y verifica con `scripts/data/descargar_datos.py` en `data/raw/`; permanece ignorado por Git debido a su tamaño. En `models/` se permiten explícitamente el pipeline definitivo y su JSON, mientras las reproducciones locales permanecen ignoradas.

El paquete está bajo `src/heladas_imata/` en lugar de usar paquetes globales llamados `data` o `models`, para evitar colisiones de importación. La estructura prevista para backend y frontend está documentada aquí; no se crean archivos vacíos ni servicios prematuros.

## Flujo de datos

`CSV SENAMHI original` → filtro IMATA y fecha `<2023-01-01` → agregación diaria → 12 X y etiqueta de siguiente fecha elegible → cuatro folds crecientes → métricas y gráficos pretest. Los parámetros del `SimpleImputer` y `StandardScaler` viven dentro del pipeline de cada fold. No se utiliza `FECHA_CORTE`, información de `t+1` como X ni datos de test.

La evaluación final tomó objetivos 2023–2024-06 **una sola vez** según el plan congelado; el evento y sus resultados están en `reports/metrics/`. El pipeline logístico definitivo se exportó mediante joblib con metadatos de versión, orden de X y condiciones de elegibilidad. La API sigue pendiente.

## Backend futuro (FastAPI, fase 3)

Responsabilidades: cargar pipeline versionado, validar exactamente 12 características en orden, rechazar entradas incompletas o de estación no soportada, devolver clase/probabilidad y metadatos, consultar series históricas y métricas, explicar predicciones sin causalidad, registrar errores. Servicios de entrenamiento y API estarán separados. Endpoints **propuestos, no implementados**: `GET /api/health`, `GET /api/stations`, `GET /api/observations`, `POST /api/predict`, `GET /api/model/metrics`.

Contrato previsto de `POST /api/predict`: identificador `IMATA`, fecha `t` histórica, 12 valores o datos horarios suficientes hasta `t`, con comprobación de cobertura y origen; respuesta con `model_version`, `source_date`, probabilidad, clase, umbral 0,5 y limitaciones. Si se reciben observaciones horarias, el servidor deberá usar **la misma función de ingeniería** que el entrenamiento. La condición de ≥20 lecturas en `t+1` solo se conoce al evaluar la etiqueta; nunca puede exigirse al usuario al pedir una inferencia. La zona horaria y latencia deben documentarse antes de habilitar fechas actuales.

Entidades futuras: `Station`, `HourlyObservation`, `DailyFeatures`, `Prediction`, `ModelMetadata`, `ValidationMetric`. El backend no afirmará que la clase es una alerta oficial o daño agrícola.

## Frontend futuro (React, TypeScript, Vite, fase 4)

Vistas previstas: panel meteorológico, selección de fecha histórica, registros observados, probabilidad/clase, historial retrospectivo, comparación de modelos, matrices, gráficos y explicación de coeficientes. Mostrar claramente fecha del CSV, cobertura y estado de evaluación. No usar datos meteorológicos ficticios como reales. No hay pantallas implementadas en esta fase.

## Mantenimiento previsto (fase 5 del desarrollo, fase 10 docente)

Con una fuente actualizada y autorizada: monitorear nulos, frecuencia, rangos, cambios de distribución, rendimiento cuando llegan etiquetas, versiones de datos/modelos y fallos de inferencia; fijar criterios de revisión y reentrenamiento antes de operar. Por ahora solo se registra el plan. La generalización a otras estaciones requerirá un estudio independiente.
