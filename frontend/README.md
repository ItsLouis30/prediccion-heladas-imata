# Frontend de Imata: arquitectura preparada

Este directorio reserva la futura interfaz académica para explorar observaciones históricas de IMATA, consultar predicciones del modelo, explicarlas y presentar su evaluación. **Aún no existe una aplicación React ejecutable.** Los archivos `.ts`, `.tsx`, `.css` y `.env.example` de esta estructura están vacíos. No hay dependencias instaladas ni configuración Vite. Las reglas de exclusión se centralizan en el [`.gitignore` raíz](../.gitignore).

La referencia técnica de implementación es [el plan de frontend](../docs/12_plan_implementacion_frontend.md). Leer también los [contratos del backend](../docs/06_backend_api.md), la [guía XAI](../docs/08_explicabilidad_xai.md) y las [rutas del backend](../backend/app/main.py) antes de programar; contrastar los tipos con `/openapi.json` cuando el servicio esté activo. La referencia visual de Dribbble orientará el diseño sin cambiar la semántica científica.

## Stack elegido

React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide React, React Router, TanStack Query, Fetch API con tipos, Recharts, React Hook Form, Zod, Vitest con React Testing Library y Playwright. La elección y el orden de instalación están descritos en el plan. Este listado **no implica que las bibliotecas estén instaladas**.

## Estructura real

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

`app/` contendrá navegación y proveedores de estado remoto. `components/` contendrá layout y estados comunes. `features/` separa las cinco pantallas y el comparador dentro del Laboratorio. `services/` centralizará el contrato HTTP; `hooks/` y `lib/` quedan disponibles si surge una necesidad concreta. `public/assets/` espera recursos aprobados; `styles/` espera tokens y estilos.

## Pantallas previstas

1. **Inicio:** estación, cobertura, estado de API/modelo/CSV y resumen del estudio.
2. **Predicción histórica:** fecha de emisión, siguiente fecha objetivo, probabilidad, observaciones y explicación local.
3. **Laboratorio:** formulario de 12 características y comparación A/B de escenarios.
4. **Explicabilidad:** coeficientes globales y aportes locales, con unidades y límites.
5. **Evaluación:** métricas guardadas del test final y comparación con modelos y baselines.

La interfaz consumirá exclusivamente `/api/v1` de FastAPI. La historia necesita el CSV SENAMHI en el **servidor**; laboratorio, XAI manual y XAI global pueden funcionar sin él cuando el modelo está disponible. El navegador nunca cargará directamente el CSV o `.joblib`. La variable futura para la URL del servicio será `VITE_API_BASE_URL`; `.env.example` sigue vacío intencionalmente. Durante la implementación, configurar esa variable con la URL del backend del entorno correspondiente, sin incluir credenciales ni fijar una URL de producción en el código. El backend debe permitir el origen de la interfaz mediante `IMATA_CORS_ORIGINS` en despliegue.

## Inicio futuro de la implementación

El desarrollador inicializará Vite React/TypeScript **en este mismo directorio**, rellenando los archivos reservados sin cambiar sus responsabilidades; después añadirá las dependencias del stack, configurará Tailwind y shadcn/ui, definirá `VITE_API_BASE_URL` por entorno y contrastará los tipos con `/openapi.json`. Seguirá las seis etapas y los criterios de aceptación del [plan técnico](../docs/12_plan_implementacion_frontend.md). No hay aún un comando `npm run dev` ni `npm run build` válido para este directorio.

La interfaz debe describir la inferencia como retrospectiva sobre la siguiente fecha del CSV. La zona horaria y latencia de publicación del producto SENAMHI no están verificadas; no presentar el proyecto como alerta oficial ni pronóstico en tiempo real.
