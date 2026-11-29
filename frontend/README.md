# Frontend de Imata

Aplicación web React + TypeScript para explorar las heladas de la estación SENAMHI IMATA (Arequipa, Perú): presenta el problema, consulta predicciones históricas, permite simular escenarios, explica cada resultado (XAI), muestra la evaluación científica y ofrece una vista experimental logística + Ridge. **Todas las salidas provienen de la API FastAPI**; el navegador nunca lee el CSV ni los artefactos `.joblib`.

> Inferencia retrospectiva con fines académicos sobre la siguiente fecha del CSV. No es una alerta meteorológica oficial ni un pronóstico en tiempo real.

## Requisitos

- Node.js 20 o superior (verificado con Node 24.11 y npm 11.6).
- Backend FastAPI del proyecto en ejecución (ver [README raíz](../README.md)). Para las vistas históricas, el backend necesita el CSV SENAMHI descargado con `scripts/data/descargar_datos.py`.

## Instalación y ejecución

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local   # opcional: ajustar VITE_API_BASE_URL
npm run dev                          # http://localhost:5173
```

En otra terminal, desde la raíz del proyecto:

```powershell
$env:IMATA_CORS_ORIGINS='http://localhost:5173'
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

| Comando | Uso |
|---|---|
| `npm run dev` | Servidor de desarrollo Vite en el puerto 5173. |
| `npm run build` | Chequeo TypeScript (`tsc -b`) y build de producción en `dist/`. |
| `npm run preview` | Sirve el build de producción localmente. |
| `npm run typecheck` | Solo chequeo de tipos. |
| `npm test` | Pruebas Vitest + React Testing Library. |
| `npm run test:e2e` | Pruebas Playwright contra el backend real. |

### `VITE_API_BASE_URL`

URL base del backend, **sin** `/api/v1` ni barra final. Plantilla en [.env.example](.env.example); por defecto `http://127.0.0.1:8000`. Se fija en tiempo de build, por lo que cada entorno compila con su propia URL. El origen público del frontend debe añadirse a `IMATA_CORS_ORIGINS` en el backend. El hosting de la SPA necesita fallback a `index.html` para las rutas del cliente.

## Pantallas

| Ruta | Sección | Contenido | Endpoints |
|---|---|---|---|
| `/` | Inicio | Hero, ficha de la estación, problemática con cifras citadas (INEI/SENAMHI), capacidades, resumen del test final y flujo del sistema. | `health`, `stations`, `model/metrics` |
| `/historica` | Predicción histórica | Fecha de emisión con cobertura y última fecha admisible; probabilidad, clase, fechas t y t+1, señales usadas, explicación local y observaciones diarias/horarias paginadas con la fecha objetivo resaltada. | `predict/historical`, `explain/historical`, `observations`, `stations` |
| `/laboratorio` | Laboratorio | Formulario de 12 variables agrupadas (etiquetas amigables, unidades, ayudas, validación Zod, `null` para ausentes, cálculo estacional desde fecha), resultado, explicación del mismo vector y comparador A/B. | `predict/features`, `explain/features`, `explain/scenarios`, `explain/global` (medianas) |
| `/explicabilidad` | Explicabilidad | Vista global (coeficientes estandarizados, magnitud, odds ratios, parámetros de imputación/escalado) y última explicación local de la sesión. | `explain/global` |
| `/evaluacion` | Evaluación | Tres etapas separadas: validación cronológica (documental), test final (API) y optimización experimental (documental); métricas, matrices de confusión, comparación con baselines. | `model/metrics`, `model/comparison` |
| `/multimodelo` | Multimodelo experimental | Salida logística + Ridge, intervalo empírico, concordancia y muestra OOF pretest. No es una alerta ni reemplaza V1. | `v2/multimodel/historical`, `v2/multimodel/oof` |
| `/informacion` | Información | Objetivo, fuente, arquitectura, algoritmo, ciclo de vida, reproducibilidad, limitaciones e interpretación responsable. | `stations`, `health` |

Las rutas V1 y V2 se consumen desde un único cliente tipado ([services/api-client.ts](src/services/api-client.ts)).

## Arquitectura

```text
frontend/
├── e2e/                         # Playwright (backend real)
├── public/assets/               # Icono propio
├── src/
│   ├── app/                     # router, providers, navegación, contexto de explicación local
│   ├── components/
│   │   ├── ui/                  # primitivas estilo shadcn/ui (Radix + Tailwind)
│   │   ├── layout/              # AppShell, Sidebar, Header (estado API/modelo/CSV, menú móvil)
│   │   └── common/              # Loading/Error/EmptyState, Notice, InfoTip, ProbabilityGauge…
│   ├── features/
│   │   ├── dashboard/           # Inicio
│   │   ├── historical/          # Predicción histórica + observaciones
│   │   ├── prediction/          # Laboratorio y campos de las 12 variables
│   │   ├── scenarios/           # Comparador A/B (dentro del Laboratorio)
│   │   ├── explainability/      # XAI global/local y gráfico de aportes
│   │   ├── evaluation/          # Evaluación científica
│   │   ├── multimodel/           # Vista experimental logística + Ridge
│   │   └── about/               # Información
│   ├── hooks/use-api.ts         # TanStack Query: claves, caché, mutaciones
│   ├── lib/                     # metadatos de variables, validación, formato, contenido documental
│   ├── services/                # contratos y cliente HTTP
│   ├── styles/globals.css       # tokens Tailwind v4
│   └── test/                    # setup y respuestas controladas solo para pruebas
└── playwright.config.ts · vite.config.ts · components.json
```

**Stack:** React 19, TypeScript 7, Vite 8, Tailwind CSS 4, primitivas shadcn/ui sobre Radix, Lucide React, React Router 7, TanStack Query 5, Fetch API tipada, Recharts 3, React Hook Form + Zod 4, Motion, Vitest + Testing Library, Playwright.

## Decisiones de interpretación

- La probabilidad (`frost_probability`) se muestra como porcentaje junto al umbral devuelto por la API; la clase siempre se acompaña de texto e icono. Los valores que redondearían a 0 % o 100 % se muestran como «< 0,1 %» o «> 99,9 %» para no sugerir certeza absoluta.
- Los aportes XAI se grafican en **log-odds** (paleta divergente validada para daltonismo: azul favorece, coral desfavorece); nunca como grados ni puntos porcentuales.
- `probability_difference_percentage_points` ya viene en puntos porcentuales y no se multiplica.
- El Laboratorio no rellena rezagos ni otras X. Solo ofrece: el ejemplo publicado en `docs/08_explicabilidad_xai.md`, las medianas de imputación que devuelve `explain/global` (etiquetadas como valores de referencia) y el cálculo de `day_sin`/`day_cos` con la misma transformación de `features.py` (día del año, período 365,25).
- La elegibilidad de una fecha la decide el servidor; la interfaz solo limita al rango de cobertura.
- La validación cronológica y la optimización experimental no las expone la API: se muestran como contenido documental con su archivo de origen ([lib/documented.ts](src/lib/documented.ts)), separadas del test final.

## Estados de error

El cliente normaliza red/CORS, timeout, `404`, `422` (con errores por campo de Pydantic), `503` y otros 5xx. La cabecera muestra el estado de API, modelo y CSV; un aviso global permite reintentar si la API no responde. Sin CSV en el servidor, solo se deshabilitan la vista histórica y las observaciones; el Laboratorio, XAI y Evaluación siguen activos. Los formularios conservan sus valores ante errores y los resultados se marcan como anteriores si cambian las entradas.

## Pruebas

```powershell
npm test
$env:PW_CHANNEL='msedge'; npm run test:e2e   # usa Edge/Chrome instalado; sin la variable, requiere `npx playwright install chromium`
```

- **Vitest (31 pruebas):** formato de probabilidades y fechas, validación de los 12 campos, conversión a `FeaturesIn` con `null`, transformación estacional, mapeo de errores 422, cliente HTTP (200/404/422/503/red/timeout), envío del Laboratorio, bloqueo por humedad inválida, orden de navegación, vista histórica sin CSV y desconexión de la API. Las respuestas simuladas viven solo en `src/test/`.
- **Playwright (6 flujos × escritorio y móvil):** contra el backend real; cubre Inicio, navegación, Laboratorio con comparación A = B (0 pp), XAI global, Evaluación y Predicción histórica. Con el CSV en el servidor, consulta 2022-12-30, recorre las observaciones diarias y horarias con paginación del servidor y verifica el mensaje para una fecha no elegible (2016-04-01, menos de 20 lecturas válidas); sin CSV, verifica que la sección quede deshabilitada.

## Limitaciones conocidas

- Sin el CSV SENAMHI en el servidor, la predicción histórica y las observaciones quedan deshabilitadas (comportamiento previsto).
- El caso 404 («sin observaciones») solo está cubierto por pruebas unitarias: en el CSV auditado no se encontró una fecha que lo produzca; las fechas con datos insuficientes devuelven 422.
- Un error inesperado de interfaz se muestra con un mensaje propio dentro del layout (`RouteError`), sin exponer la pantalla técnica del router.
- La explicación local mostrada en Explicabilidad vive en memoria de la sesión y se pierde al recargar.
- El bloque de gráficos (Recharts) pesa ~135 kB gzip; se carga de forma diferida por ruta.
- Sin modo oscuro en esta versión.
