# Plan de implementación del frontend de Imata

**Estado:** plan base cumplido para las vistas V1 y una vista experimental V2. La referencia visual de Dribbble se usa solo como inspiración. El frontend consume exclusivamente resultados de FastAPI; no entrena ni calcula predicciones por su cuenta. Las rutas V2 y la vista `/multimodelo` se documentan en [integracion_multimodelo_v2](16_integracion_multimodelo_v2.md).

## 1. Punto de partida y alcance

- Proyecto: `prediccion_heladas_imata/`; backend en `backend/app/`, paquete científico en `src/heladas_imata/`, frontend por crear en `frontend/`.
- API versionada bajo `/api/v1`; documentación OpenAPI local en `http://127.0.0.1:8000/docs` y esquema JSON en `/openapi.json`. Leer [backend/README.md](../backend/README.md), [contratos de API](06_backend_api.md), [guía XAI](08_explicabilidad_xai.md) y [verificación HTTP](09_verificacion_integracion_xai.md) antes de codificar.
- Stack definido: React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide React, React Router, TanStack Query, Fetch API, Recharts, React Hook Form, Zod, Vitest con React Testing Library y Playwright. **Nada está instalado todavía.**
- Ámbito visible: estación **IMATA** y periodo histórico cubierto. Mostrar siempre que la predicción es para la siguiente fecha del CSV y que no constituye alerta oficial ni pronóstico operativo.

## 2. Stack y justificación

| Responsabilidad | Tecnología | Motivo |
|---|---|---|
| Interfaz | React + TypeScript | Componentes reutilizables y contratos de datos tipados. |
| Construcción | Vite | Inicio y build ligeros para una SPA académica. |
| Estilos y UI | Tailwind CSS + shadcn/ui | Tokens y componentes accesibles adaptables a la referencia visual. |
| Iconos | Lucide React | Iconografía consistente. |
| Navegación | React Router | Cinco vistas con rutas claras. |
| Estado remoto | TanStack Query | Carga, error, caché e invalidación de solicitudes al backend. |
| Transporte | Fetch API con cliente tipado | Una base URL y manejo consistente de respuestas HTTP sin cliente adicional. |
| Gráficos | Recharts | Visualizaciones de observaciones, métricas y aportes XAI. |
| Formularios | React Hook Form + Zod | Estado de los doce campos y validación alineada con Pydantic. |
| Pruebas | Vitest + React Testing Library; Playwright | Componentes, flujos e integración de extremo a extremo. |

No hay requisito de cuentas de usuario en esta versión. No añadir Redux, Next.js ni otro backend sin un nuevo requisito concreto.

## 3. Arquitectura física preparada

```text
frontend/
├── public/assets/.gitkeep
├── src/
│   ├── app/{router.tsx,providers.tsx}
│   ├── components/
│   │   ├── ui/.gitkeep
│   │   ├── layout/{AppShell.tsx,Sidebar.tsx,Header.tsx}
│   │   └── common/{LoadingState.tsx,ErrorState.tsx,EmptyState.tsx}
│   ├── features/
│   │   ├── dashboard/DashboardPage.tsx
│   │   ├── historical/HistoricalPage.tsx
│   │   ├── prediction/PredictionPage.tsx
│   │   ├── explainability/ExplainabilityPage.tsx
│   │   ├── scenarios/ScenarioComparison.tsx
│   │   └── evaluation/EvaluationPage.tsx
│   ├── services/{api-client.ts,api-types.ts}
│   ├── hooks/.gitkeep
│   ├── lib/.gitkeep
│   ├── styles/globals.css
│   ├── App.tsx
│   └── main.tsx
├── .env.example
└── README.md
```

Todos los `.ts`, `.tsx` y `.css` anteriores tienen **cero bytes**; son marcadores de responsabilidad, no código. `ui/`, `hooks/`, `lib/` y `public/assets/` se conservan con `.gitkeep`. `app/` alojará router y providers; `components/` el layout y estados comunes; `features/` separa los cinco flujos; `services/` contendrá tipos y Fetch; `styles/` los futuros tokens. No crear más niveles hasta que una funcionalidad lo justifique.

La variable prevista es `VITE_API_BASE_URL`, **sin valor escrito todavía** en `.env.example`; durante el desarrollo se configurará con la URL del backend que corresponda a cada entorno. FastAPI acepta por defecto `http://localhost:5173`; para otro origen debe ajustarse `IMATA_CORS_ORIGINS`. Un proxy local de Vite puede simplificar desarrollo, pero no sustituye la configuración CORS de producción. El navegador no leerá el CSV ni el `.joblib`. Las exclusiones de dependencias, builds y archivos `.env` locales se mantienen únicamente en el [`.gitignore` raíz](../.gitignore); la plantilla `.env.example` permanece versionada.

## 4. Sistema visual y navegación

La identidad será meteorología científica, fría, moderna y minimalista. La futura imagen de Dribbble orientará composición y ritmo visual, sin copiarla. Tema claro inicial; tarjetas redondeadas, espacio amplio, tipografía legible, barra lateral y encabezado contextual. Los gráficos deben priorizar ejes, unidades y leyendas claros.

| Uso propuesto | Color | Regla |
|---|---|---|
| Fondo nieve | `#F8FBFF` | Superficie principal. |
| Superficie hielo | `#EAF4FF` | Tarjetas o secciones. |
| Azul claro | `#B9DFFF` | Bordes y acentos suaves. |
| Azul medio | `#5DA9E9` | Acento interactivo, sujeto a contraste. |
| Azul profundo | `#1E4E8C` | Acciones y títulos. |
| Azul oscuro | `#0F2747` | Texto principal. |
| Coral, ámbar, verde | `#E85D75`, `#F5B942`, `#34B27B` | Estados semánticos; siempre acompañarlos de texto y valor. |

Navegación principal: **Inicio → Predicción histórica → Laboratorio → Explicabilidad → Evaluación**. El comparador A/B vive en Laboratorio. Rutas de interfaz sugeridas: `/`, `/historica`, `/laboratorio`, `/explicabilidad`, `/evaluacion`; son rutas del futuro cliente, **no** endpoints de FastAPI. En móvil la barra lateral se convertirá en navegación accesible sin ocultar el contexto de estación y periodo. Una misma acción principal debe tener un lugar claro.

## 5. Pantallas y responsabilidades

| Pantalla | Objetivo y contenido mínimo | Fuente real |
|---|---|---|
| Inicio (`DashboardPage`) | Pregunta predictiva, estación IMATA, cobertura, estado de modelo e historia, resumen de evidencia y accesos. Distinguir observación histórica de predicción. | `health`, `stations`, `model/metrics` si disponible. |
| Predicción histórica (`HistoricalPage`) | Elegir **fecha de emisión** elegible; presentar fecha objetivo devuelta, clase, probabilidad, características calculadas por backend, explicación local y observaciones cercanas. La respuesta de predicción no incluye las 12 X: usar `explain/historical` para verlas en `features`, sin recalcularlas en el cliente. | `stations`, `predict/historical`, `explain/historical`, `observations`. |
| Laboratorio (`PredictionPage`) | Introducir exactamente 12 entradas con nombre y unidad, `null` explícito si faltan, validación y resultado; explicación local del mismo vector. Un panel `ScenarioComparison` compara A/B, sus probabilidades, aportes, advertencias y diferencia en puntos porcentuales. | `predict/features`, `explain/features`, `explain/scenarios`. |
| Explicabilidad (`ExplainabilityPage`) | Vista global de coeficientes estandarizados, odds ratios e imputación; contexto de logit, probabilidad reconstruida y aportes locales obtenidos en Histórica o Laboratorio, sin persistir datos sensibles. Aclarar que XAI describe el modelo y no causalidad. | `explain/global` y resultado local de los flujos anteriores; puede volver a solicitar la explicación con el mismo input. |
| Evaluación (`EvaluationPage`) | Métricas finales, matriz de confusión por modelo, balanced accuracy, Brier, recall, especificidad, F1, baselines y periodos. Diferenciar validación pretest, test final y optimización experimental según documentación verificable; la API de métricas expone el test final, no todos los folds. | `model/metrics`, `model/comparison`; documentación del repositorio para contexto de validación. |

El Laboratorio no debe rellenar automáticamente rezagos, día seno/coseno ni otras X derivadas si no se conoce una serie anterior. Mostrar significado y unidad; la información manual es una simulación del modelo. En predicción histórica, el backend construye X desde observaciones hasta `t`. No presentarla como una predicción actual.

## 6. Contratos HTTP verificados

Verificado contra las once rutas de [main.py](../backend/app/main.py) y los modelos de [schemas.py](../backend/app/schemas.py). `200` indica éxito; FastAPI puede responder `422` a parámetros inválidos. Las rutas que leen CSV pueden responder `503` si falta o es incompatible. Las rutas de modelo pueden responder `503` si el pipeline no carga. `404` está documentado expresamente para una fecha histórica sin observaciones. `model/metrics` y `model/comparison` leen `reports/metrics/test_final.csv`, **no** el CSV meteorológico.

| Método y ruta | Parámetros o cuerpo | Respuesta 200 | Consumidor y estado de carga | CSV meteorológico | Caché sugerida |
|---|---|---|---|---|---|
| GET `/api/v1/health` | Ninguno. | `HealthOut`: `status`, `model_loaded`, `model_version`, `historical_data_available`. | Todas; indicador de comprobación y reintento. | No. | Corta; actualizar al recuperar foco o reintentar. |
| GET `/api/v1/stations` | Ninguno. | `StationOut[]`: id, nombre, región, país, coordenadas, altitud, cobertura, disponibilidad histórica y límites. | Inicio, Histórica; carga de ficha. | No para listar; reporta disponibilidad. | Larga para metadatos, invalidar si cambia `health`. |
| GET `/api/v1/observations` | Query: `station`, `start_date`, `end_date` requeridos; `resolution=daily|hourly`, `offset≥0`, `1≤limit≤200`. | `ObservationsOut`: `station`, `resolution`, `source`, `total`, `offset`, `limit`, `items` diarios u horarios. | Histórica; gráfico y tabla paginada. | Sí. | Por combinación de fechas, resolución y página; no pedir toda la serie. |
| POST `/api/v1/predict/features` | `FeaturesIn`: las 12 X. | `PredictionOut`: estación, fechas opcionales, clase, probabilidad, umbral, modelo, versión, fuente, ámbito y límites. | Laboratorio; carga al enviar. | No. | No caché global; conservar resultado solo para el vector enviado. |
| POST `/api/v1/predict/historical` | `HistoricalIn`: `station`, `emission_date`. | `PredictionOut` con ambas fechas. | Histórica; carga por fecha. | Sí. | Por estación, fecha y versión de modelo; invalidar al cambiar fecha. |
| GET `/api/v1/model/metrics` | Ninguno. | `MetricsOut`: `selected_before_test`, `train_period`, `test_target_period`, `results: MetricRowOut[]`. | Evaluación, resumen de Inicio; carga de métricas. | No; requiere archivo de métricas finales. | Larga; son resultados guardados. |
| GET `/api/v1/model/comparison` | Ninguno. | `ComparisonOut`: `selection_rule`, `selected_model`, `results: MetricRowOut[]`. | Evaluación; carga de comparación. | No; requiere archivo de métricas finales. | Larga. |
| POST `/api/v1/explain/features` | `FeaturesIn`. | `ExplanationOut`: `PredictionOut` más logit, probabilidades reconstruida y del pipeline, diferencia numérica, contribuciones, variables destacadas e imputadas, interpretación. | Laboratorio/XAI; carga de explicación. | No. | Por vector y versión, solo en sesión. |
| GET `/api/v1/explain/global` | Ninguno. | `GlobalExplanationOut`: versión, intercepto, `features: GlobalFeatureOut[]`, transformación y límites. | XAI; carga de vista global. | No. | Larga por versión de modelo. |
| POST `/api/v1/explain/historical` | `HistoricalIn`. | `ExplanationOut`, con X en `features`. | Histórica/XAI; carga por fecha. | Sí. | Por estación, fecha y versión, solo en sesión. |
| POST `/api/v1/explain/scenarios` | `ScenarioIn`: `original: FeaturesIn`, `modified: FeaturesIn`. | `ScenarioOut`: ambas explicaciones, diferencia en puntos porcentuales, cambios de aportes en log-odds, cambio de clase y advertencias. | Laboratorio; carga del par A/B. | No. | No caché global; resultado asociado al par enviado. |

**Errores por ruta:** `health` y `stations` pueden fallar por red/servidor; `health` responde 200 con `status=degraded` si no carga el modelo. `observations` puede devolver 422 (estación, fechas, intervalo o paginación) y 503 (CSV ausente/incompatible). `predict/features` y `explain/features` pueden devolver 422 (cuerpo) o 503 (modelo). `predict/historical` y `explain/historical` pueden devolver 422 (estación, fecha, horas insuficientes), 404 (sin observaciones) o 503 (CSV/modelo o datos incompatibles). `model/metrics` y `model/comparison` pueden devolver 503 si falta el archivo de resultados. `explain/global` puede devolver 503 si falta el modelo. `explain/scenarios` puede devolver 422 por cualquiera de los dos vectores y 503 por el modelo. Cualquier ruta puede sufrir error de red o error HTTP de infraestructura; no convertirlos en un resultado científico.

**Subcontratos para gráficos y tablas.** Cada `MetricRowOut` contiene `modelo`, `n_train`, `n_test`, `positivos_test`, `negativos_test`, `tn`, `fp`, `fn`, `tp`, `balanced_accuracy`, `recall_helada`, `especificidad_no_helada`, `f1_no_helada`, `f1_helada`, `brier`. Cada fila diaria trae fecha, mín/máx/media °C, humedad media %, lluvia mm, `valid_temperature_hours` y `rows`; la fila horaria trae fecha, hora y mediciones que pueden ser `null`. `FeatureContributionOut` aporta `name`, `input_value`, `used_value`, `imputed`, `transformed_value`, `coefficient`, `contribution_log_odds`, `direction`. `GlobalFeatureOut` añade descripción, unidad, coeficiente estandarizado, magnitud, odds ratio por desviación de entrenamiento y parámetros del imputador/escalador.

`FeaturesIn` exige **todas** estas claves, cada una numérica finita o `null`: `tmin_t`, `tmax_t`, `tmean_t`, `rh_t`, `rain_t`, `tmin_lag1`, `tmin_lag2`, `tmin_lag7`, `tmin_mean3`, `rh_lag1`, `day_sin`, `day_cos`. Humedad entre 0 y 100; lluvia no negativa; seno y coseno entre −1 y 1. Los campos extra se rechazan. El orden JSON es libre; la UI debe preservar el orden fijo del modelo al mostrarlas. Tomar las unidades exactas de [metadatos del modelo](../models/logistica_imata_v1.json). En campos faltantes, enviar la clave con `null`, nunca `NaN`, texto vacío o un número inventado.

El máximo de intervalo de observaciones es **366 días** en resolución diaria y **31 días** en horaria (diferencia entre extremos). La cobertura publicada de la estación es 2015-01-01 a 2024-06-30, pero una predicción histórica exige fecha objetivo siguiente dentro de ella: la última emisión admisible es **2024-06-29**, además de requerir al menos 20 temperaturas horarias válidas ese día. Una fecha dentro de cobertura puede carecer de observaciones o ser inelegible. No inferir elegibilidad solo por el calendario.

## 7. Estado remoto, errores y reglas de presentación

TanStack Query administrará consultas de solo lectura, claves que incluyan todos los filtros y cancelación de solicitudes obsoletas. Los POST de predicción y XAI se lanzarán al confirmar un formulario o fecha; evitar solicitudes repetidas por cada pulsación. El cliente Fetch normalizará status HTTP, `detail` de FastAPI y fallos de red, sin sustituir el mensaje científico. Nunca cargar CSV ni `.joblib` en navegador.

| Situación | Comportamiento de la interfaz |
|---|---|
| API disponible; modelo e historia presentes | Mostrar ficha, funciones y datos; cada sección maneja su propia carga. |
| Backend desconectado, timeout o error de red | Estado global de conexión y reintento; conservar entradas del formulario; no mostrar una predicción antigua como nueva. |
| `health.model_loaded=false` o `503` de modelo | Deshabilitar predicción y XAI dependientes del modelo; explicar indisponibilidad. Ficha de estación y observaciones pueden seguir disponibles. |
| `health.historical_data_available=false` o `503` de CSV | Deshabilitar observaciones, predicción y explicación históricas; conservar Laboratorio, XAI manual y global, si hay modelo. No confundirlo con falta de archivo de métricas. |
| `503` de métricas finales | Mostrar error local en Evaluación; no fabricar valores con números copiados a mano. |
| `404` en fecha histórica | Informar ausencia de observaciones para esa fecha; permitir cambiarla. |
| `422` por fecha, estación, intervalo o características | Mantener entradas, mostrar mensaje del servidor junto al formulario; vincular el error al campo cuando sea identificable. |
| Valores faltantes admitidos | Mostrar ausencia y `imputed_features` en resultados; explicar que el pipeline imputó con valores de entrenamiento. |
| Solicitud en progreso | Indicador visible, botón de envío temporalmente inactivo y resultado anterior marcado como anterior u oculto. |
| Respuesta 200 sin elementos en `observations.items` | Estado vacío con rango consultado y controles para variar filtros o página. |
| Resultado válido | Mostrar clase, probabilidad formateada, umbral, versión, ámbito y limitaciones; fecha objetivo solo si el backend la devuelve. |
| Pantalla móvil | Navegación, formularios y gráficos legibles, sin tablas cortadas ni dependencia de hover. |

`frost_probability` va de 0 a 1 y se formatea como porcentaje; `frost_class` es 0/1, `threshold` se muestra desde la respuesta. Las barras XAI usan `contribution_log_odds`, **no porcentaje**. `probability_difference_percentage_points` ya está en puntos porcentuales y no se multiplica otra vez por 100. Las advertencias de escenarios no son inferencias causales. Los reportes de heladas de 2025 citados en el README motivan el proyecto, pero no validan el modelo en fechas nuevas.

## 8. Etapas de desarrollo del frontend

Las etapas son secuenciales. Cada entrega debe poder revisarse sin alterar backend, modelo, test ni evidencia científica. La imagen de Dribbble llegará antes del trabajo visual final; adaptar composición sin copiar recursos ajenos.

| Etapa | Dependencia | Trabajo posterior | Criterio de aceptación |
|---|---|---|---|
| 1. Inicialización y fundamentos | Este plan y referencia visual cuando llegue. | Inicializar Vite React/TS dentro de `frontend/`; instalar stack; configurar Tailwind/shadcn, tokens, router, layout y estados comunes. | Cinco rutas navegables, diseño base responsive, tipos y build inicial sin errores; sin datos falsos de predicción. |
| 2. Infraestructura API | Etapa 1 y FastAPI local. | `VITE_API_BASE_URL`, cliente Fetch tipado, tipos contrastados con OpenAPI, Query provider, errores, timeouts y CORS. | `health` y `stations` reales visibles; 200, 422, 404, 503 y red tratados; ninguna URL fija de producción en componentes. |
| 3. Funcionalidades principales | Etapa 2. | Dashboard, histórico, observaciones paginadas, laboratorio con RHF/Zod y 12 entradas. | Fechas, rangos y unidades correctos; predicción solo tras envío; estados de CSV y modelo verificados; valores ausentes como `null`. |
| 4. XAI | Etapa 3 y contratos XAI. | Explicación global y local, gráfico de contribuciones, comparador A/B dentro de Laboratorio. | Log-odds y probabilidad distinguidos; reconstrucción mostrada; A=B devuelve delta 0; advertencias y límites visibles. |
| 5. Evaluación científica | Etapa 2; puede seguir a 4 para revisar la narrativa completa. | Métricas guardadas, matrices, comparaciones con baselines, gráficos de observaciones y contexto documental de validación/optimización. | Test final y validación pretest etiquetados sin mezclarse; gráficos con unidades/periodos; sin métricas calculadas de datos inexistentes. |
| 6. Calidad y cierre | Etapas 1–5. | Accesibilidad, móvil/tablet, pruebas de componentes y E2E, integración HTTP real, build, revisión de bundle y preparación de hosting. | Flujos críticos funcionan con CSV presente y ausente; teclado/lector, errores y estados vacíos comprobados; despliegue configura API/CORS sin exponer archivos científicos. |

## 9. Pruebas, accesibilidad y despliegue

- **Pruebas:** Vitest + React Testing Library para validación de 12 campos, formato de fechas, estados y cliente HTTP; Playwright para navegación, histórico, laboratorio, XAI y evaluación. Usar respuestas controladas solo en pruebas de UI y una pasada de integración contra FastAPI real. Los contratos deben revisarse con `/openapi.json`; [smoke test XAI](../scripts/verification/smoke_xai_http.py) es referencia del backend, no sustituto de la prueba desde navegador. No reejecutar el notebook 07.
- **Accesibilidad:** etiquetas y unidades asociadas a inputs, errores anunciables, foco visible, navegación por teclado, semántica de tablas y gráficos con resumen textual. Coral, ámbar y verde siempre con texto e icono/valor; verificar contraste de la paleta en sus usos reales. Respetar reducción de movimiento si se incorporan transiciones.
- **Despliegue:** `VITE_API_BASE_URL` es la URL pública de FastAPI por entorno; se configurará al implementar, con `.env.example` hoy vacío. Para desarrollo, FastAPI permite `http://localhost:5173` por defecto; el origen público exacto debe añadirse a `IMATA_CORS_ORIGINS`. Un proxy de Vite puede facilitar desarrollo local, pero no corrige CORS de producción. El hosting de la SPA necesita fallback a `index.html` para rutas del cliente. Confirmar que la API y su CSV autorizado estén disponibles antes de activar la vista histórica pública. Ninguna credencial, CSV ni `.joblib` irá en el bundle.
- **Aceptación global:** build y chequeo TypeScript sin errores; pantallas V1 más la vista experimental V2; datos de respuesta reales; 12 X exactas en V1; rutas V1/V2 mapeadas; estados 200/422/404/503/red; límites científicos visibles; pruebas y despliegue documentados. La vista multimodelo mantiene sus restricciones experimentales.

## 10. Riesgos y decisiones pendientes

1. **Historia en producción:** el CSV SENAMHI de 50,47 MB está fuera de Git. Hace falta decidir un mecanismo autorizado para alojarlo en el backend de despliegue, verificar integridad y tiempos de respuesta. La UI debe degradarse con claridad si falta.
2. **Disponibilidad temporal:** zona horaria y latencia de publicación de la fuente no están confirmadas. La interfaz no debe prometer alertas ni pronósticos actuales.
3. **Una estación y un periodo:** IMATA y el test hasta junio de 2024 delimitan la evidencia. No extrapolar a otras localidades, años recientes ni daños agrícolas.
4. **Coherencia manual:** el laboratorio admite combinaciones físicamente raras. Mostrar advertencias de la API y no suponer que mover una variable causa el cambio de probabilidad.
5. **Diseño y hosting:** la referencia visual y el proveedor del frontend llegarán después. Pueden ajustar presentación, sin cambiar los contratos científicos.
6. **Coste de observaciones:** `read_hourly` recorre el CSV para cada consulta. Respetar filtros, límite y caché por rango; medir latencia antes de prometer exploración amplia.

No es necesario reentrenar el modelo para construir la UI. La validación externa posterior a junio de 2024 sigue pendiente y debe figurar como límite. Antes de codificar, se contrastará este plan con OpenAPI por si el backend cambia.

## 11. Documentación de entrega

Al terminar, registrar comandos de instalación y ejecución, variable de entorno, capturas o recorrido de cada flujo, pruebas realizadas, errores conocidos y cualquier divergencia respecto de OpenAPI. Mantener el frontend dentro de `frontend/`; no modificar datos, métricas, notebooks históricos, configuración congelada ni modelo oficial para facilitar la interfaz.
