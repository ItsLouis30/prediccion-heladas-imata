/**
 * Respuestas controladas SOLO para pruebas automatizadas. Siguen la forma de los
 * contratos de la API; nunca se importan desde el código de la aplicación.
 */
import { FEATURE_NAMES, type ExplanationOut, type HealthOut, type PredictionOut, type StationOut } from "@/services/api-types";

export const healthOk: HealthOut = { status: "ok", model_loaded: true, model_version: "1.0.0", historical_data_available: false };

export const station: StationOut = {
  id: "IMATA", name: "Imata", region: "Arequipa", country: "Perú", latitude: -15.8427, longitude: -71.0906, altitude_m: 4475,
  historical_start: "2015-01-01", historical_end: "2024-06-30", historical_data_available: false,
  limitations: ["Zona horaria y latencia del producto no confirmadas"],
};

export const prediction: PredictionOut = {
  station: "IMATA", emission_date: null, target_date: null, frost_class: 1, frost_probability: 0.9, threshold: 0.5,
  model: "regresion_logistica", model_version: "1.0.0", source: "prueba", scope: "prueba", limitations: [],
};

export const explanation: ExplanationOut = {
  ...prediction,
  intercept_log_odds: 1, total_log_odds: 2.197, reconstructed_probability: 0.9, pipeline_probability: 0.9, numerical_difference: 0,
  features: FEATURE_NAMES.map((name, i) => ({
    name, input_value: i === 7 ? null : 1, used_value: 1, imputed: i === 7, transformed_value: 0.1, coefficient: 0.5,
    contribution_log_odds: i % 2 ? 0.2 : -0.1, direction: i % 2 ? "favorece_helada" : "desfavorece_helada",
  })),
  top_favoring: ["tmax_t"], top_opposing: ["tmin_t"], imputed_features: ["tmin_lag7"], interpretation: "Prueba",
};

/** Simula `fetch` respondiendo por ruta; registra los cuerpos enviados. */
export function routeFetch(routes: Record<string, unknown>) {
  const calls: Array<{ path: string; body: unknown }> = [];
  const fn = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const path = url.pathname.replace(/^\/api\/v[12]/, "");
    calls.push({ path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (!(path in routes)) return new Response(JSON.stringify({ detail: "No simulado" }), { status: 503 });
    return new Response(JSON.stringify(routes[path]), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fn, calls };
}
