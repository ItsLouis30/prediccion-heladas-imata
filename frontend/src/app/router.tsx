import { lazy } from "react";
import { createBrowserRouter, type RouteObject } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { NotFoundPage } from "./NotFoundPage";
import { RouteError } from "./RouteError";

const DashboardPage = lazy(() => import("@/features/dashboard/DashboardPage"));
const HistoricalPage = lazy(() => import("@/features/historical/MultimodelHistoricalPage"));
const PredictionPage = lazy(() => import("@/features/prediction/MultimodelLabPage"));
const ExperimentalRunsPage = lazy(() => import("@/features/runs/ExperimentalRunsPage"));
const ExplainabilityPage = lazy(() => import("@/features/explainability/ExplainabilityPage"));
const EvaluationPage = lazy(() => import("@/features/evaluation/EvaluationPage"));
const DatasetPage = lazy(() => import("@/features/dataset/DatasetPage"));
const MultimodelPage = lazy(() => import("@/features/multimodel/MultimodelPage"));
const AboutPage = lazy(() => import("@/features/about/AboutPage"));

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      {
        // Ruta sin ruta propia: un error en una página conserva la barra lateral y la cabecera.
        errorElement: <RouteError />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: "historica", element: <HistoricalPage /> },
          { path: "laboratorio", element: <PredictionPage /> },
          { path: "corridas", element: <ExperimentalRunsPage /> },
          { path: "explicabilidad", element: <ExplainabilityPage /> },
          { path: "evaluacion", element: <EvaluationPage /> },
          { path: "dataset", element: <DatasetPage /> },
          { path: "multimodelo", element: <MultimodelPage /> },
          { path: "informacion", element: <AboutPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
