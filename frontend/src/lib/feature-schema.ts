/**
 * Validación Zod de las 12 características, alineada con `FeaturesIn` (Pydantic):
 * número finito o vacío (→ `null`); humedad 0–100; lluvia ≥ 0; seno/coseno en [−1, 1].
 * El formulario trabaja con texto para admitir coma decimal y campos vacíos.
 */
import { z } from "zod";
import { FEATURE_NAMES, type FeatureName, type FeaturesIn } from "@/services/api-types";
import { FEATURES } from "./features";

export type FeatureFormValues = Record<FeatureName, string>;

/** Convierte texto del usuario en número; `null` si está vacío; `NaN` si es inválido. */
export function parseFeatureText(text: string): number | null {
  const normalized = text.trim().replace(/\s/g, "").replace("−", "-").replace(",", ".");
  if (normalized === "") return null;
  if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(normalized)) return Number.NaN;
  return Number(normalized);
}

function fieldSchema(name: FeatureName) {
  const meta = FEATURES[name];
  return z.string().superRefine((text, ctx) => {
    const value = parseFeatureText(text);
    if (value === null) return;
    if (!Number.isFinite(value)) {
      ctx.addIssue({ code: "custom", message: "Escribe un número (usa punto o coma decimal) o deja el campo vacío." });
      return;
    }
    if (meta.min !== undefined && value < meta.min) {
      ctx.addIssue({ code: "custom", message: rangeMessage(name) });
      return;
    }
    if (meta.max !== undefined && value > meta.max) ctx.addIssue({ code: "custom", message: rangeMessage(name) });
  });
}

function rangeMessage(name: FeatureName): string {
  const meta = FEATURES[name];
  if (meta.group === "humedad") return "La humedad debe estar entre 0 y 100 %.";
  if (meta.group === "precipitacion") return "La precipitación no puede ser negativa.";
  return "Debe estar entre −1 y 1.";
}

export const featureFormSchema = z.object(
  Object.fromEntries(FEATURE_NAMES.map((name) => [name, fieldSchema(name)])) as Record<FeatureName, ReturnType<typeof fieldSchema>>,
);

export function emptyFeatureValues(): FeatureFormValues {
  return Object.fromEntries(FEATURE_NAMES.map((n) => [n, ""])) as FeatureFormValues;
}

/** Valores de formulario → cuerpo `FeaturesIn` con las 12 claves explícitas. */
export function toFeaturesIn(values: FeatureFormValues): FeaturesIn {
  return Object.fromEntries(FEATURE_NAMES.map((name) => [name, parseFeatureText(values[name] ?? "")])) as FeaturesIn;
}

export function fromFeaturesIn(features: Partial<Record<FeatureName, number | null>>, digits = 4): FeatureFormValues {
  return Object.fromEntries(
    FEATURE_NAMES.map((name) => {
      const value = features[name];
      return [name, value === null || value === undefined ? "" : String(Number(value.toFixed(digits)))];
    }),
  ) as FeatureFormValues;
}

/**
 * Revisión de coherencia en el navegador. Replica las mismas dos reglas que la API
 * aplica a los escenarios (`scenario_warnings`), para avisar antes de enviar.
 */
export function coherenceHints(features: FeaturesIn): string[] {
  const hints: string[] = [];
  const { tmin_t, tmean_t, tmax_t, day_sin, day_cos } = features;
  if (tmin_t !== null && tmean_t !== null && tmax_t !== null && !(tmin_t <= tmean_t && tmean_t <= tmax_t)) {
    hints.push("La mínima, el promedio y la máxima del día no están en orden (mínima ≤ promedio ≤ máxima).");
  }
  if (day_sin !== null && day_cos !== null && Math.abs(day_sin ** 2 + day_cos ** 2 - 1) > 0.1) {
    hints.push("El seno y el coseno estacionales no corresponden a un mismo día del año. Usa el cálculo desde una fecha.");
  }
  return hints;
}

/** Asocia errores 422 de Pydantic (`loc: ["body", (escenario,) campo]`) a cada campo. */
export function serverFieldErrors(
  issues: Array<{ loc: Array<string | number>; msg: string }>,
  scope?: "original" | "modified",
): Partial<Record<FeatureName, string>> {
  const result: Partial<Record<FeatureName, string>> = {};
  for (const issue of issues) {
    const loc = issue.loc.map(String);
    if (scope && !loc.includes(scope)) continue;
    const field = loc.find((part): part is FeatureName => (FEATURE_NAMES as readonly string[]).includes(part));
    if (field) result[field] = issue.msg.replace(/^Value error, /, "");
  }
  return result;
}

/**
 * Escenario de ejemplo publicado en `docs/08_explicabilidad_xai.md`.
 * Es un vector ilustrativo para explorar el modelo, no una observación real.
 */
export const DOCUMENTED_EXAMPLE: FeaturesIn = {
  tmin_t: -3, tmax_t: 8, tmean_t: 1, rh_t: 65, rain_t: 0, tmin_lag1: -2, tmin_lag2: -1,
  tmin_lag7: null, tmin_mean3: -2, rh_lag1: 70, day_sin: 0.5, day_cos: -0.8,
};
