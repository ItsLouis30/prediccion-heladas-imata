import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { AppProviders, createQueryClient } from "@/app/providers";
import { routes } from "@/app/router";
import { explanation, healthOk, routeFetch, station } from "@/test/fixtures";
import type { MultimodelOut } from "@/services/api-types";
import { interpretMultimodel } from "./interpretation";

const response: MultimodelOut = {
  station: "IMATA", emission_date: "2022-08-15", target_date: "2022-08-16",
  logistic: { ...explanation, frost_probability: 0.8, frost_class: 1, threshold: 0.5 },
  ridge: { prediction_c: 1.2, lower_c: -1.8, upper_c: 4.2, reconstructed_c: 1.2,
    numerical_difference_c: 0, intercept_c: 0.5, top_warming: [], top_cooling: [], imputed_features: [],
    features: [{ name: "tmin_t", input_value: -2, used_value: -2, imputed: false, transformed_value: -1,
      coefficient_standardized: -0.4, contribution_c: 0.7 }] },
  agreement: "logistica_helada_ridge_no_helada", observed_target_min_c: -0.7,
  source: "prueba", scope: "histórica", model_versions: { logistica: "1", ridge: "2" }, limitations: [],
};

afterEach(() => vi.unstubAllGlobals());

describe("interpretación determinista V2", () => {
  it("describe discrepancia, observación e intervalo solo desde la respuesta", () => {
    const text = interpretMultimodel(response);
    expect(text.disagree).toBe(true);
    expect(text.headline).toMatch(/80[.,]0 %/);
    expect(text.comparison).toContain("quedó dentro");
    expect(text.xaiRidge).toMatch(/0[.,]70 °C/);
    expect(text.xaiLogistic).toContain("log-odds");
  });
  it("reconoce concordancia y observación fuera del intervalo", () => {
    const text = interpretMultimodel({ ...response, agreement: "ambos_helada", observed_target_min_c: -4 });
    expect(text.disagree).toBe(false);
    expect(text.comparison).toContain("quedó fuera");
  });
});

it("presenta métricas separadas y la consulta V2, y limpia el resultado al cambiar la fecha", async () => {
  const official = { modelo: "logistica", n_test: 545, balanced_accuracy: 0.878070, brier: 0.085563 };
  const { fn, calls } = routeFetch({ "/health": healthOk, "/stations": [station],
    "/multimodel/oof": { items: [], total: 0, offset: 0, limit: 12 },
    "/model/metrics": { results: [official] }, "/multimodel/historical": response });
  vi.stubGlobal("fetch", vi.fn(fn));
  const router = createMemoryRouter(routes, { initialEntries: ["/multimodelo"] });
  render(<AppProviders client={createQueryClient()}><RouterProvider router={router} /></AppProviders>);
  expect(await screen.findByRole("heading", { name: "Dos perspectivas para una misma fecha" })).toBeInTheDocument();
  expect(await screen.findByText(/545 casos elegibles/)).toBeInTheDocument();
  expect(screen.getByText(/Ridge no tiene test final independiente/)).toBeInTheDocument();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /Consultar resultados/ }));
  expect(await screen.findByText("Los modelos discrepan")).toBeInTheDocument();
  expect(screen.getByText(/La mínima horaria observada fue/)).toBeInTheDocument();
  expect(calls.some((call) => call.path === "/multimodel/historical")).toBe(true);
  await user.clear(screen.getByLabelText("Fecha de emisión"));
  expect(screen.queryByText("Los modelos discrepan")).not.toBeInTheDocument();
});
