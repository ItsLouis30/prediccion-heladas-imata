# Frontend de Imata

Aplicación web React + TypeScript para explorar las heladas de la estación SENAMHI IMATA (Arequipa, Perú). Integra la clasificación logística oficial y la regresión Ridge experimental en ocho secciones, con XAI visual completo, cuatro corridas, pestaña académica Dataset y asistente contextual. **Todas las predicciones provienen de FastAPI**; el navegador nunca lee el CSV ni los artefactos `.joblib`.

> Inferencia retrospectiva con fines académicos sobre la siguiente fecha del CSV. No es una alerta meteorológica oficial ni un pronóstico en tiempo real.

## Requisitos

- Node.js 20 o superior (despliegue fijado y verificado con Node 22.23.5 y npm 11.7).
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

En Render, el Blueprint de la raíz obtiene `VITE_API_BASE_URL` de la URL pública del servicio `imata-v2-api`; no debe configurarse manualmente ni contener secretos. Publica `dist/` como sitio estático y aplica el fallback SPA. Ver [la guía de despliegue](../docs/25_despliegue_render.md).

## Pantallas

| Ruta | Sección | Contenido | Endpoints |
|---|---|---|---|
| `/` | Inicio | Hero, ficha de la estación, problemática y posibles efectos generales en salud, agricultura, ganadería y economía familiar con fuentes oficiales; capacidades, test final y flujo. | `health`, `stations`, `model/metrics` |
| `/historica` | Predicción histórica | Fecha de emisión, ambas salidas, intervalos, XAI local, asistente y observaciones; 21 características disponibles en detalle. | `v2/multimodel/historical`, `v2/assistant`, `v1/observations` |
| `/laboratorio` | Laboratorio interactivo | 21 entradas agrupadas, fecha que deriva estacionalidad, nulos diferenciados, imputación visible, ambos modelos y XAI completo. | `v2/multimodel/features`, `v2/assistant` |
| `/corridas` | Corridas experimentales | Cuatro casos reales pretest con OOF guardado separado de la inferencia serializada; edición y carga en laboratorio. | `v2/multimodel/historical`, `v2/multimodel/features`, `v2/assistant` |
| `/explicabilidad` | Explicabilidad | Coeficientes globales de ambos modelos y aportes locales en log-odds y °C. | `v1/explain/global`, `v2/ridge/global` |
| `/evaluacion` | Evaluación | Test independiente del clasificador separado de validación pretest Ridge; tablas por fold y baselines. | `v1/model/metrics`, `v1/model/comparison` |
| `/dataset` | Dataset | Fuente oficial, diccionario, muestra real pretest, EDA congelado, calidad, características, objetivos y división temporal. | JSON estático reproducible; no consulta el CSV ni Gemini |
| `/multimodelo` | Compatibilidad | Vista V2 original accesible mediante enlace directo, fuera de la navegación principal. | `v2/multimodel/historical`, `v2/multimodel/oof` |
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
│   │   ├── prediction/          # Laboratorio V2 y editor sincronizado de 21 variables
│   │   ├── scenarios/           # Comparador V1 conservado para compatibilidad
│   │   ├── runs/                # Cuatro corridas pretest
│   │   ├── assistant/           # Informe y chat contextual
│   │   ├── explainability/      # XAI global/local y gráfico de aportes
│   │   ├── evaluation/          # Evaluación científica
│   │   ├── dataset/             # Procedencia, calidad, EDA y ciclo de datos
│   │   ├── multimodel/           # Resultado compartido de ambos modelos y vista heredada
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
- El Laboratorio calcula solo media/variación/diferencias de mínimas y amplitud térmica cuando las entradas necesarias existen; `day_sin`/`day_cos` provienen de la fecha elegida con periodo 365,25. Las sumas de lluvia y variaciones horarias se dejan ausentes si el usuario no dispone de ellas. Los deslizadores usan percentiles pretest 1–99; no cambian el rango físico admitido por el backend.
- Un control nulo mantiene visible el slider con un marcador neutro en la mediana de referencia, pero sigue enviando `null` hasta la primera interacción. El laboratorio bloquea el envío completamente vacío, resume por modelo las variables disponibles y pendientes, y desplaza suavemente al resultado respetando movimiento reducido. «Cargar valores de referencia» asigna voluntariamente valores del entrenamiento.
- Los sliders usan gris azulado mientras están vacíos y azul institucional después de recibir un valor. Botones, desplegables, resultados, XAI y respuestas incorporan transiciones breves; `prefers-reduced-motion` reduce animaciones y desactiva el desplazamiento suave.
- Las tarjetas usan coral o verde para comunicar la clase, no intensidad ni peligro oficial. Ridge usa una escala −20 a +10 °C con el cero en dos tercios del recorrido y destaca cuando el intervalo empírico atraviesa 0 °C.
- El asistente presenta dos tarjetas: significado —incluidas brevemente las consecuencias potenciales— y recomendaciones preventivas. Distingue visualmente `Gemini` de `Asistente local`; las medidas proceden de una base oficial acotada y no convierten la salida en diagnóstico de daños ni en alerta operativa.
- El contexto del asistente incluye nombres españoles junto a los identificadores internos y solicita la misma precisión visual de las tarjetas: un decimal para probabilidad y dos para temperaturas o aportes.
- La elegibilidad de una fecha la decide el servidor; la interfaz solo limita al rango de cobertura.
- La validación cronológica y la optimización experimental no las expone la API: se muestran como contenido documental con su archivo de origen ([lib/documented.ts](src/lib/documented.ts)), separadas del test final.

## Estados de error

El cliente normaliza red/CORS, timeout, `404`, `422` (con errores por campo de Pydantic), `503` y otros 5xx. La cabecera muestra el estado de API, modelo y CSV; un aviso global permite reintentar si la API no responde. Sin CSV en el servidor, solo se deshabilitan la vista histórica y las observaciones; el Laboratorio, XAI y Evaluación siguen activos. Los formularios conservan sus valores ante errores y los resultados se marcan como anteriores si cambian las entradas.

## Pruebas

```powershell
npm test
$env:PW_CHANNEL='msedge'; npm run test:e2e   # usa Edge/Chrome instalado; sin la variable, requiere `npx playwright install chromium`
```

- **Vitest:** cubre contratos, interpretación V2, 21 entradas, derivaciones legítimas, límites físicos, navegación y la nueva pestaña Dataset. Sus pruebas focalizadas verifican cifras, fuentes, búsqueda del diccionario, muestra pretest y exclusión del test en el EDA.
- **Playwright (escritorio y móvil):** la auditoría integral previa recorrió las siete secciones existentes entonces, sincronización de deslizador y número, laboratorio, ambos gráficos XAI, chat de respaldo, cuatro corridas y consulta histórica. Dataset se verificó en esta fase mediante typecheck, build y pruebas focalizadas, sin iniciar una nueva auditoría visual extensa.

## Limitaciones conocidas

- Sin el CSV SENAMHI en el servidor, la predicción histórica y las observaciones quedan deshabilitadas (comportamiento previsto).
- El caso 404 («sin observaciones») solo está cubierto por pruebas unitarias: en el CSV auditado no se encontró una fecha que lo produzca; las fechas con datos insuficientes devuelven 422.
- Un error inesperado de interfaz se muestra con un mensaje propio dentro del layout (`RouteError`), sin exponer la pantalla técnica del router.
- La explicación local mostrada en Explicabilidad vive en memoria de la sesión y se pierde al recargar.
- El bloque de gráficos (Recharts) pesa ~135 kB gzip; se carga de forma diferida por ruta.
- Sin modo oscuro en esta versión.
