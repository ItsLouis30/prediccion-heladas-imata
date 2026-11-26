/** Formato numérico y de fechas en español (Perú). */
const LOCALE = "es-PE";

export function formatPercent(value: number, digits = 1): string {
  return `${(value * 100).toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits })} %`;
}

/**
 * Probabilidad del modelo como porcentaje. Evita mostrar «100 %» o «0 %» por redondeo,
 * que sugerirían una certeza que el modelo no tiene.
 */
export function formatProbability(value: number, digits = 1): string {
  const step = 10 ** -digits / 100;
  if (value > 0 && value < step) return `< ${formatPercent(step, digits)}`;
  if (value < 1 && value > 1 - step) return `> ${formatPercent(1 - step, digits)}`;
  return formatPercent(value, digits);
}

export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Número con signo explícito (+/−), útil para log-odds y diferencias. */
export function formatSigned(value: number, digits = 2): string {
  const abs = formatNumber(Math.abs(value), digits);
  if (Math.abs(value) < 0.5 * 10 ** -digits) return abs;
  return `${value > 0 ? "+" : "−"}${abs}`;
}

export function formatInteger(value: number): string {
  return value.toLocaleString(LOCALE, { maximumFractionDigits: 0 });
}

/** Interpreta `YYYY-MM-DD` como fecha civil local (sin desplazamiento UTC). */
export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

export function clampIso(iso: string, min: string, max: string): string {
  if (iso < min) return min;
  if (iso > max) return max;
  return iso;
}

export function formatDate(iso: string | null | undefined, style: "long" | "short" | "medium" = "long"): string {
  if (!iso) return "—";
  const date = parseIsoDate(iso);
  if (style === "short") return date.toLocaleDateString(LOCALE, { day: "2-digit", month: "short" });
  if (style === "medium") return date.toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric" });
  return date.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
