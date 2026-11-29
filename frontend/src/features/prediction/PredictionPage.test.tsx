import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { AppProviders, createQueryClient } from "@/app/providers";
import { routes } from "@/app/router";
import { explanation, healthOk, prediction, routeFetch, station } from "@/test/fixtures";

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <AppProviders client={createQueryClient()}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("Laboratorio", () => {
  it("envía las 12 claves con null para campos vacíos y muestra la probabilidad", async () => {
    const { fn, calls } = routeFetch({
      "/health": healthOk,
      "/stations": [station],
      "/explain/global": { model_version: "1.0.0", intercept_log_odds: 1, features: [], transformation: "", limitations: [] },
      "/predict/features": prediction,
      "/explain/features": explanation,
    });
    vi.stubGlobal("fetch", vi.fn(fn));
    const user = userEvent.setup();
    renderAt("/laboratorio");

    await user.type(await screen.findByLabelText("Temperatura mínima del día", {}, { timeout: 8000 }), "-3,5");
    await user.type(screen.getByLabelText("Humedad promedio del día"), "60");
    await user.click(screen.getByRole("button", { name: /calcular probabilidad/i }));

    expect(await screen.findByText("Clasificado como helada", {}, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getAllByText(/90[.,]0 %/).length).toBeGreaterThan(0);

    const sent = calls.find((c) => c.path === "/predict/features")!.body as Record<string, number | null>;
    expect(Object.keys(sent)).toHaveLength(12);
    expect(sent.tmin_t).toBe(-3.5);
    expect(sent.rh_t).toBe(60);
    expect(sent.tmax_t).toBeNull();
    expect(calls.find((c) => c.path === "/explain/features")!.body).toEqual(sent);
    // Explicación del mismo vector, con aviso de imputación.
    expect(await screen.findByText(/Un dato no estaba disponible/)).toBeInTheDocument();
  }, 20000);

  it("bloquea el envío con humedad fuera de rango", async () => {
    const { fn, calls } = routeFetch({ "/health": healthOk, "/stations": [station] });
    vi.stubGlobal("fetch", vi.fn(fn));
    const user = userEvent.setup();
    renderAt("/laboratorio");

    await user.type(await screen.findByLabelText("Humedad promedio del día", {}, { timeout: 8000 }), "150");
    await user.click(screen.getByRole("button", { name: /calcular probabilidad/i }));

    expect(await screen.findByText("La humedad debe estar entre 0 y 100 %.", {}, { timeout: 8000 })).toBeInTheDocument();
    expect(calls.some((c) => c.path === "/predict/features")).toBe(false);
  });
});

describe("Navegación y estados", () => {
  it("muestra las seis secciones e Información al final", async () => {
    const { fn } = routeFetch({ "/health": healthOk, "/stations": [station] });
    vi.stubGlobal("fetch", vi.fn(fn));
    renderAt("/informacion");
    expect(await screen.findByRole("heading", { name: "Acerca del proyecto" }, { timeout: 8000 })).toBeInTheDocument();
    const nav = screen.getAllByRole("navigation", { name: "Navegación principal" })[0];
    const labels = Array.from(nav.querySelectorAll("a")).map((a) => a.getAttribute("aria-label"));
    expect(labels).toEqual(["Inicio", "Predicción histórica", "Laboratorio", "Explicabilidad", "Evaluación", "Multimodelo experimental", "Información"]);
  });

  it("deshabilita la consulta histórica si el CSV no está en el servidor", async () => {
    const { fn } = routeFetch({ "/health": healthOk, "/stations": [station] });
    vi.stubGlobal("fetch", vi.fn(fn));
    renderAt("/historica");
    expect(await screen.findByText("Los datos históricos no están disponibles en el servidor", {}, { timeout: 8000 })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: /consultar predicción/i })).toBeDisabled());
  });

  it("informa la desconexión de la API sin mostrar datos inventados", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))));
    renderAt("/evaluacion");
    expect(await screen.findByText("La API de Imata no responde", {}, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.queryByText("0.878")).not.toBeInTheDocument();
  }, 15000);
});
