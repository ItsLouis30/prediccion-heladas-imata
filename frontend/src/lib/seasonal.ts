/**
 * Transformación estacional oficial, idéntica a `src/heladas_imata/features.py`:
 *   doy = día del año (1–366, como pandas `dayofyear`)
 *   day_sin = sin(2π·doy/365,25)   day_cos = cos(2π·doy/365,25)
 * Solo se usa para ayudar a completar los dos campos del Laboratorio.
 */
import { parseIsoDate } from "./format";

export function dayOfYear(iso: string): number {
  const date = parseIsoDate(iso);
  const start = new Date(date.getFullYear(), 0, 1);
  const ms = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(start.getFullYear(), 0, 1);
  return Math.round(ms / 86_400_000) + 1;
}

export function seasonalComponents(iso: string): { day_sin: number; day_cos: number; doy: number } {
  const doy = dayOfYear(iso);
  const angle = (2 * Math.PI * doy) / 365.25;
  return { day_sin: Math.sin(angle), day_cos: Math.cos(angle), doy };
}
