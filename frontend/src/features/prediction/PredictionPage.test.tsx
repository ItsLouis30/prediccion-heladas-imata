import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { AppProviders, createQueryClient } from "@/app/providers";
import { routes } from "@/app/router";
import { explanation, healthOk, routeFetch, station } from "@/test/fixtures";
import { deriveFeatures, seasonalFromDate, EMPTY_RIDGE, RIDGE_NAMES } from "@/lib/ridge-features";
import type { MultimodelOut } from "@/services/api-types";

function renderAt(path: string) {
  return render(<AppProviders client={createQueryClient()}><RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} /></AppProviders>);
}

const multimodel: MultimodelOut = {
  station: "IMATA", emission_date: null, target_date: null, logistic: explanation,
  ridge: { prediction_c: -2, lower_c: -4, upper_c: 0.3, reconstructed_c: -2, numerical_difference_c: 0, intercept_c: 0,
    features: RIDGE_NAMES.map((name) => ({ name, input_value: null, used_value: 0, imputed: true, transformed_value: 0, coefficient_standardized: 0, contribution_c: 0 })),
    top_warming: [], top_cooling: [], imputed_features: [] },
  agreement: "ambos_helada", observed_target_min_c: null, source: "prueba", scope: "simulación", model_versions: { logistica: "1", ridge: "2" }, limitations: [],
};

afterEach(() => vi.unstubAllGlobals());

it("envía 21 características solo al confirmar y conserva faltantes explícitos", async () => {
  const { fn, calls } = routeFetch({ "/multimodel/features": multimodel, "/assistant": { answer: "Lectura basada en los resultados.", recommendations: [], evidence_fields: [], provider_status: "fallback", context_mode: "features", model_version: null } });
  vi.stubGlobal("fetch", vi.fn(fn));
  const user = userEvent.setup();
  renderAt("/laboratorio");
  await user.type(await screen.findByLabelText("Temperatura mínima del día"), "-3.5");
  expect(calls.some((call) => call.path === "/multimodel/features")).toBe(false);
  await user.click(screen.getByRole("button", { name: "Simular predicción" }));
  expect(await screen.findByText(/Probabilidad estimada de helada/)).toBeInTheDocument();
  expect(await screen.findByRole("img", { name: "Doce contribuciones de la regresión logística" }, { timeout: 8000 })).toBeInTheDocument();
  expect(await screen.findByRole("img", { name: "Veintiuna contribuciones de Ridge" }, { timeout: 8000 })).toBeInTheDocument();
  expect(screen.queryByText("Comparación histórica")).not.toBeInTheDocument();
  expect(screen.queryByText(/Comparación A\/B/)).not.toBeInTheDocument();
  const sent = calls.find((call) => call.path === "/multimodel/features")!.body as Record<string, number | null>;
  expect(Object.keys(sent)).toHaveLength(21);
  expect(sent.tmin_t).toBe(-3.5);
  expect(sent.rain_sum7).toBeNull();
}, 20000);

it("bloquea humedad fuera del intervalo físico", async () => {
  const { fn, calls } = routeFetch({});
  vi.stubGlobal("fetch", vi.fn(fn));
  const user = userEvent.setup();
  renderAt("/laboratorio");
  await user.type(await screen.findByLabelText("Humedad promedio del día"), "150");
  expect(screen.getByRole("button", { name: "Simular predicción" })).toBeDisabled();
  expect(calls.some((call) => call.path === "/multimodel/features")).toBe(false);
});

it("mantiene el nulo aunque muestra el slider y lo sincroniza en la primera interacción", async () => {
  const { fn, calls } = routeFetch({});
  vi.stubGlobal("fetch", vi.fn(fn));
  const user = userEvent.setup();
  renderAt("/laboratorio");
  const number = await screen.findByLabelText("Temperatura mínima del día");
  const slider = screen.getByRole("slider", { name: "Temperatura mínima del día, deslizador" });
  expect(number).toHaveValue(null);
  expect(slider).toHaveAttribute("data-state", "empty");
  expect(slider).toHaveAttribute("aria-valuetext", expect.stringContaining("Sin dato"));
  expect(screen.getByRole("button", { name: "Simular predicción" })).toBeDisabled();
  expect(calls.some((call) => call.path === "/multimodel/features")).toBe(false);
  fireEvent.change(slider, { target: { value: "-5" } });
  expect(number).toHaveValue(-5);
  expect(slider).toHaveValue("-5");
  expect(slider).toHaveAttribute("data-state", "filled");
  await user.clear(number);
  expect(number).toHaveValue(null);
  expect(slider).toBeInTheDocument();
  expect(slider).toHaveAttribute("data-state", "empty");
  expect(slider).toHaveAttribute("aria-valuetext", expect.stringContaining("Sin dato"));
});

it("deriva solo variables sustentadas y usa el día del año correcto", () => {
  const f = deriveFeatures({ ...EMPTY_RIDGE, tmin_t: -4, tmin_lag1: -2, tmin_lag2: -3, tmax_t: 10 });
  expect(f.tmin_delta1).toBe(-2);
  expect(f.temp_range_t).toBe(14);
  expect(f.tmin_mean3).toBe(-3);
  expect(f.rain_sum7).toBeNull();
  const season = seasonalFromDate("2022-01-01")!;
  expect(season.day_sin).toBeCloseTo(Math.sin(2 * Math.PI / 365.25));
  expect(season.day_cos).toBeCloseTo(Math.cos(2 * Math.PI / 365.25));
});

it("muestra ocho secciones con Dataset e Información al final", async () => {
  const { fn } = routeFetch({ "/health": healthOk, "/stations": [station] });
  vi.stubGlobal("fetch", vi.fn(fn));
  renderAt("/informacion");
  expect(await screen.findByRole("heading", { name: "Acerca del proyecto" })).toBeInTheDocument();
  const nav = screen.getAllByRole("navigation", { name: "Navegación principal" })[0];
  expect(Array.from(nav.querySelectorAll("a")).map((item) => item.getAttribute("aria-label"))).toEqual(["Inicio", "Predicción histórica", "Laboratorio interactivo", "Corridas experimentales", "Explicabilidad", "Evaluación", "Dataset", "Información"]);
});

it("deshabilita la consulta histórica si no hay CSV", async () => {
  const { fn } = routeFetch({ "/health": healthOk, "/stations": [station] });
  vi.stubGlobal("fetch", vi.fn(fn));
  renderAt("/historica");
  expect(await screen.findByRole("button", { name: "Consultar ambos modelos" }, { timeout: 8000 })).toBeDisabled();
});
