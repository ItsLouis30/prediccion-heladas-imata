import { FEATURE_NAMES, type RidgeFeaturesIn } from "@/services/api-types";
import { featureLabel } from "./features";
import ranges from "./ridge-ranges.json";

export const RIDGE_NAMES = [...FEATURE_NAMES, "tmin_delta1", "tmin_delta2", "tmin_std3", "temp_range_t", "rh_std3", "rain_sum3", "rain_sum7", "hourly_temp_std_t", "hourly_rh_std_t"] as const;
export type RidgeName = (typeof RIDGE_NAMES)[number];
export const RIDGE_RANGES = ranges.features as Record<RidgeName, { p01: number; p99: number; median: number; min: number; max: number; available: number; missing: number }>;
export const EXTRA_LABELS: Record<Exclude<RidgeName, (typeof FEATURE_NAMES)[number]>, [string, string]> = {
  tmin_delta1: ["Cambio de mínima frente a ayer", "°C"],
  tmin_delta2: ["Cambio de mínima frente a hace 2 días", "°C"],
  tmin_std3: ["Variación de mínimas de 3 días", "°C"],
  temp_range_t: ["Amplitud térmica del día", "°C"],
  rh_std3: ["Variación de humedad de 3 días", "%"],
  rain_sum3: ["Lluvia acumulada de 3 días", "mm"],
  rain_sum7: ["Lluvia acumulada de 7 días", "mm"],
  hourly_temp_std_t: ["Variación horaria de temperatura", "°C"],
  hourly_rh_std_t: ["Variación horaria de humedad", "%"],
};
export function ridgeFeatureLabel(name: string): string {
  return name in EXTRA_LABELS ? EXTRA_LABELS[name as keyof typeof EXTRA_LABELS][0] : featureLabel(name);
}
export const EMPTY_RIDGE = Object.fromEntries(RIDGE_NAMES.map((name) => [name, null])) as RidgeFeaturesIn;
export const MEDIAN_RIDGE = Object.fromEntries(RIDGE_NAMES.map((name) => [name, RIDGE_RANGES[name].median])) as RidgeFeaturesIn;

function sampleStd(values: number[]): number | null {
  if (values.length < 2) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length - 1));
}

export function deriveFeatures(features: RidgeFeaturesIn): RidgeFeaturesIn {
  const f = { ...features };
  f.tmin_delta1 = f.tmin_t !== null && f.tmin_lag1 !== null ? f.tmin_t - f.tmin_lag1 : null;
  f.tmin_delta2 = f.tmin_t !== null && f.tmin_lag2 !== null ? f.tmin_t - f.tmin_lag2 : null;
  const minima = [f.tmin_lag2, f.tmin_lag1, f.tmin_t].filter((v): v is number => v !== null);
  f.tmin_mean3 = minima.length ? minima.reduce((a, b) => a + b, 0) / minima.length : null;
  f.tmin_std3 = sampleStd(minima);
  f.temp_range_t = f.tmin_t !== null && f.tmax_t !== null ? f.tmax_t - f.tmin_t : null;
  return f;
}

export function seasonalFromDate(date: string): Pick<RidgeFeaturesIn, "day_sin" | "day_cos"> | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [year, month, day] = date.split("-").map(Number);
  const utc = Date.UTC(year, month - 1, day);
  const parsed = new Date(utc);
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return null;
  const doy = (utc - Date.UTC(year, 0, 1)) / 86400000 + 1;
  return { day_sin: Math.sin(2 * Math.PI * doy / 365.25), day_cos: Math.cos(2 * Math.PI * doy / 365.25) };
}

export function featureWarnings(f: RidgeFeaturesIn): string[] {
  const warnings: string[] = [];
  for (const name of RIDGE_NAMES) {
    const value = f[name];
    if (value === null) continue;
    if (!Number.isFinite(value)) warnings.push(`${name}: introduce un número finito.`);
    else if (value < RIDGE_RANGES[name].p01 || value > RIDGE_RANGES[name].p99) warnings.push(`${name}: fuera del intervalo central 1–99 % observado en 2015–2022.`);
  }
  if (f.tmin_t !== null && f.tmax_t !== null && f.tmin_t > f.tmax_t) warnings.push("La mínima del día supera la máxima.");
  if (f.tmean_t !== null && f.tmin_t !== null && f.tmax_t !== null && (f.tmean_t < f.tmin_t || f.tmean_t > f.tmax_t)) warnings.push("El promedio del día está fuera de la mínima y máxima.");
  return warnings;
}

export function physicalErrors(f: RidgeFeaturesIn): string[] {
  const errors: string[] = [];
  for (const name of RIDGE_NAMES) {
    const value = f[name];
    if (value === null) continue;
    if (!Number.isFinite(value)) errors.push(`${name}: número no válido.`);
    if ((name === "rh_t" || name === "rh_lag1") && (value < 0 || value > 100)) errors.push(`${name}: la humedad debe estar entre 0 y 100 %.`);
    if ((name === "day_sin" || name === "day_cos") && (value < -1 || value > 1)) errors.push(`${name}: el componente estacional debe estar entre −1 y 1.`);
    if ((name === "rain_t" || name.startsWith("rain_") || name.endsWith("std3") || name.startsWith("hourly_") || name === "temp_range_t") && value < 0) errors.push(`${name}: no puede ser negativo.`);
  }
  return errors;
}
