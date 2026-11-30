import { afterEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppProviders, createQueryClient } from "@/app/providers";
import { routeFetch } from "@/test/fixtures";
import { EMPTY_RIDGE } from "@/lib/ridge-features";
import { AssistantPanel } from "./AssistantPanel";

afterEach(() => vi.unstubAllGlobals());

it("muestra respaldo sin clave y limpia el chat al cambiar el contexto", async () => {
  const { fn, calls } = routeFetch({ "/assistant": { answer: "El intervalo describe incertidumbre empírica.", potential_consequences: "El frío podría afectar a personas vulnerables.", recommendations: ["Hogar: utiliza ropa abrigadora."], sources: [{ institution: "MINSA", title: "Bajas temperaturas", url: "https://www.gob.pe/68966-que-son-las-bajas-temperaturas-medidas-preventivas", scope: "Prevención" }], evidence_fields: ["interval"], provider_status: "fallback", context_mode: "features", model_version: null } });
  vi.stubGlobal("fetch", vi.fn(fn));
  const user = userEvent.setup();
  const client = createQueryClient();
  const view = render(<AppProviders client={client}><AssistantPanel context={{ mode: "features", features: EMPTY_RIDGE }} /></AppProviders>);
  expect(await screen.findByText("El intervalo describe incertidumbre empírica.")).toBeInTheDocument();
  expect(screen.getByText("El frío podría afectar a personas vulnerables.")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Recomendaciones para la población" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "¿Qué consecuencias podría tener?" })).not.toBeInTheDocument();
  expect(screen.getByText("Asistente local")).toBeInTheDocument();
  expect(calls.filter((call) => call.path === "/assistant")).toHaveLength(1);
  await user.click(screen.getByText("Preguntar sobre este resultado"));
  await user.click(screen.getByRole("button", { name: "¿Qué significa el intervalo?" }));
  await user.click(screen.getByRole("button", { name: /^Preguntar$/ }));
  expect(await screen.findByText("Pregunta:")).toBeInTheDocument();
  expect(screen.getAllByText("Asistente local:").length).toBeGreaterThan(0);
  expect(calls.filter((call) => call.path === "/assistant").length).toBeGreaterThanOrEqual(2);
  view.rerender(<AppProviders client={client}><AssistantPanel context={{ mode: "features", features: { ...EMPTY_RIDGE, tmin_t: -5 } }} /></AppProviders>);
  expect(screen.queryByText("Pregunta:")).not.toBeInTheDocument();
});
