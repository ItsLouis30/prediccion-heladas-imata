import { useState, type ComponentType } from "react";
import { CalendarDays, Clock3, CloudRain, Droplets, Sun, Thermometer, ThermometerSnowflake, Wind } from "lucide-react";
import { Notice } from "@/components/common/Notice";
import { InfoTip } from "@/components/common/InfoTip";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FEATURES } from "@/lib/features";
import { deriveFeatures, EXTRA_LABELS, featureWarnings, MEDIAN_RIDGE, RIDGE_NAMES, RIDGE_RANGES, seasonalFromDate, type RidgeName } from "@/lib/ridge-features";
import { FEATURE_NAMES, type RidgeFeaturesIn } from "@/services/api-types";

const BASE = new Set<string>(FEATURE_NAMES);
const DERIVED = new Set<RidgeName>(["tmin_mean3", "tmin_delta1", "tmin_delta2", "tmin_std3", "temp_range_t"]);
const CURRENT_TEMP: RidgeName[] = ["tmin_t", "tmax_t", "tmean_t"];
const PREVIOUS_TEMP: RidgeName[] = ["tmin_lag1", "tmin_lag2", "tmin_lag7", "tmin_mean3"];
const HUMIDITY: RidgeName[] = ["rh_t", "rh_lag1"];
const PRECIPITATION: RidgeName[] = ["rain_t"];
const RIDGE_ADVANCED = RIDGE_NAMES.filter((name) => !BASE.has(name));

const EXTRA_HELP: Record<string, string> = {
  tmin_delta1: "Diferencia entre la mínima del día y la del día anterior.",
  tmin_delta2: "Diferencia entre la mínima del día y la registrada hace dos días.",
  tmin_std3: "Resume cuánto variaron las mínimas durante los tres días recientes.",
  temp_range_t: "Diferencia entre la temperatura máxima y mínima del día.",
  rh_std3: "Resume cuánto cambió la humedad durante los tres días recientes.",
  rain_sum3: "Lluvia acumulada durante los tres días recientes.",
  rain_sum7: "Lluvia acumulada durante los siete días recientes.",
  hourly_temp_std_t: "Variación de las lecturas horarias de temperatura del día.",
  hourly_rh_std_t: "Variación de las lecturas horarias de humedad del día.",
};

function iconFor(name: RidgeName): ComponentType<{ className?: string; "aria-hidden"?: boolean }> {
  if (name === "tmin_t") return ThermometerSnowflake;
  if (name === "tmax_t") return Sun;
  if (name.includes("lag") || name.includes("delta") || name === "tmin_mean3" || name === "tmin_std3") return Clock3;
  if (name.startsWith("rh") || name.includes("rh_")) return Droplets;
  if (name.startsWith("rain")) return CloudRain;
  if (name.startsWith("day_")) return CalendarDays;
  if (name.startsWith("hourly")) return Wind;
  return Thermometer;
}

function referenceText(name: RidgeName, low: number, high: number, unit: string): string {
  const digits = Math.max(Math.abs(low), Math.abs(high)) < 2 ? 2 : 1;
  const range = `${low.toFixed(digits)} a ${high.toFixed(digits)}${unit ? ` ${unit}` : ""}`;
  if (name.startsWith("rh")) return `Menor humedad ↔ mayor humedad · ${range}`;
  if (name.startsWith("rain")) return `Menos lluvia ↔ más lluvia · ${range}`;
  if (name.includes("temp") || name.startsWith("tmin") || name.startsWith("tmax") || name.startsWith("tmean")) return `Más bajo ↔ más alto · ${range}`;
  return `Intervalo habitual del entrenamiento: ${range}`;
}

export function RidgeFeatureEditor({ value, onChange, initialDate = "" }: { value: RidgeFeaturesIn; onChange: (next: RidgeFeaturesIn) => void; initialDate?: string; compact?: boolean }) {
  const [date, setDate] = useState(initialDate);
  const warnings = featureWarnings(value);
  const set = (name: RidgeName, next: number | null) => {
    if (name === "day_sin" || name === "day_cos") setDate("");
    const changed = { ...value, [name]: next };
    onChange(DERIVED.has(name) ? changed : deriveFeatures(changed));
  };

  const field = (name: RidgeName) => {
    const base = BASE.has(name);
    const meta = base ? FEATURES[name as keyof typeof FEATURES] : null;
    const [label, unit] = meta ? [meta.label, meta.unit === "adimensional" ? "" : meta.unit] : EXTRA_LABELS[name as keyof typeof EXTRA_LABELS];
    const help = meta?.help ?? EXTRA_HELP[name] ?? "Característica meteorológica utilizada por Ridge.";
    const range = RIDGE_RANGES[name];
    const min = meta?.min ?? (name.startsWith("rh_") && name !== "rh_std3" ? 0 : name === "day_sin" || name === "day_cos" ? -1 : name.startsWith("rain_") || name.endsWith("std3") || name.startsWith("hourly_") || name === "temp_range_t" ? 0 : undefined);
    const max = meta?.max ?? (name === "day_sin" || name === "day_cos" ? 1 : name === "rh_t" || name === "rh_lag1" ? 100 : undefined);
    const step = name.startsWith("day_") ? .0001 : .01;
    const sliderMin = Math.max(min ?? -Infinity, Math.floor(range.p01 / step) * step);
    const sliderMax = Math.min(max ?? Infinity, Math.ceil(range.p99 / step) * step);
    const Icon = iconFor(name);
    const missing = value[name] === null;
    const visualValue = missing ? range.median : value[name]!;
    return <div key={name} className={cn("rounded-xl border p-3 transition-[border-color,background-color,box-shadow] duration-200", missing ? "border-line bg-snow/70" : "border-frost bg-white/90 shadow-sm")}>
      <div className="mb-2 flex items-start justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><Icon className="size-4 shrink-0 text-sky-strong" aria-hidden /><label htmlFor={`${name}-number`} className="text-sm font-medium text-ink">{label}</label><InfoTip>{help}</InfoTip></div><span className="shrink-0 text-xs text-ink-muted">{unit}</span></div>
      <div className="flex items-center gap-2"><input type="range" data-state={missing ? "empty" : "filled"} aria-label={`${label}, deslizador`} aria-valuetext={missing ? "Sin dato; marcador en la referencia visual" : `${value[name]} ${unit}`} min={sliderMin} max={sliderMax} step={step} value={Math.min(sliderMax, Math.max(sliderMin, visualValue))} onChange={(event) => set(name, Number(event.target.value))} className="imata-range min-w-0 flex-1" /><input id={`${name}-number`} type="number" min={min} max={max} step="any" value={missing ? "" : Number(value[name]!.toFixed(4))} placeholder="Sin dato" onChange={(event) => set(name, event.target.value === "" ? null : Number(event.target.value))} className={cn("w-28 rounded-lg border px-2 py-1.5 text-sm tabular text-ink transition-[border-color,background-color,box-shadow] duration-200", missing ? "border-line bg-snow placeholder:text-ink-muted" : "border-frost bg-white focus:border-sky focus:ring-2 focus:ring-sky/20")} /></div>
      {missing && <p className="mt-1 text-[11px] font-medium text-ink-muted">Sin dato · el marcador indica solo una referencia visual.</p>}
      <p className="mt-1.5 text-[11px] text-ink-muted">{referenceText(name, range.p01, range.p99, unit)}{DERIVED.has(name) ? " · calculable desde datos recientes" : ""}</p>
    </div>;
  };

  const group = (title: string, description: string, names: RidgeName[], collapsible = false) => {
    const content = <><p className="mb-3 text-xs text-ink-muted">{description}</p><div className="grid gap-3 sm:grid-cols-2">{names.map(field)}</div></>;
    return collapsible ? <details className="group rounded-2xl border border-line bg-white/50 p-4 transition-colors duration-200 open:border-frost open:bg-white/70"><summary className="cursor-pointer font-semibold text-deep transition-colors hover:text-sky-strong">{title} · {names.length} variables</summary><div className="mt-3">{content}</div></details> : <section><h3 className="mb-1 font-semibold text-deep">{title}</h3>{content}</section>;
  };

  return <div className="space-y-5">
    <section className="rounded-2xl border border-sky/30 bg-ice/40 p-4"><div className="flex flex-wrap items-end gap-3"><label className="text-sm font-medium text-ink"><span className="flex items-center gap-2"><CalendarDays className="size-4 text-sky-strong" aria-hidden /> Fecha del día de emisión</span><input type="date" value={date} onChange={(event) => { const chosen = event.target.value; setDate(chosen); const season = seasonalFromDate(chosen); if (season) onChange({ ...value, ...season }); }} className="mt-1 block rounded-xl border border-line bg-white px-3 py-2 text-ink" /></label><Button type="button" size="sm" variant="soft" onClick={() => onChange(deriveFeatures(MEDIAN_RIDGE))}>Cargar valores de referencia</Button><Button type="button" size="sm" variant="ghost" onClick={() => { setDate(""); onChange(Object.fromEntries(RIDGE_NAMES.map((name) => [name, null])) as RidgeFeaturesIn); }}>Limpiar</Button></div><p className="mt-2 text-xs text-ink-soft">La fecha calcula automáticamente la estacionalidad. Todas las entradas representan condiciones conocidas hasta ese día; los modelos estiman el día siguiente.</p>{date && <p className="mt-2 text-xs font-medium text-deep">Estacionalidad calculada automáticamente para {date}.</p>}</section>
    <p className="text-xs text-ink-muted">Los rangos visibles resumen el 1–99 % del entrenamiento y están redondeados solo para facilitar su lectura. Los campos conservan la precisión enviada a la API.</p>
    {group("Temperaturas del día", "Mínima, máxima y promedio registrados durante el día de emisión.", CURRENT_TEMP)}
    {group("Temperaturas de días anteriores", "Aportan contexto de las condiciones meteorológicas recientes.", PREVIOUS_TEMP, true)}
    {group("Humedad ambiental", "Porcentaje de humedad presente en el aire durante el día y el día anterior.", HUMIDITY)}
    {group("Precipitación", "Lluvia acumulada durante el día. Un milímetro equivale a un litro de agua por metro cuadrado.", PRECIPITATION)}
    <details className="group rounded-2xl border border-line bg-white/50 p-4 transition-colors duration-200 open:border-frost open:bg-white/70"><summary className="cursor-pointer font-semibold text-deep transition-colors hover:text-sky-strong">Fecha y estacionalidad · edición manual avanzada</summary><p className="mt-2 text-xs text-ink-muted">Normalmente se calculan desde la fecha. Si editas seno o coseno manualmente, la fecha se desasocia para evitar una combinación incoherente.</p><div className="mt-3 grid gap-3 sm:grid-cols-2">{(["day_sin", "day_cos"] as RidgeName[]).map(field)}</div></details>
    <details className="group rounded-2xl border border-line bg-white/50 p-4 transition-colors duration-200 open:border-frost open:bg-white/70"><summary className="cursor-pointer font-semibold text-deep transition-colors hover:text-sky-strong">Características avanzadas de Ridge · 9 variables</summary><p className="mt-2 text-xs text-ink-muted">Las acumulaciones y variaciones requieren observaciones previas u horarias. Déjalas sin dato si no se conocen; Ridge aplicará las medianas aprendidas en entrenamiento.</p><div className="mt-3 grid gap-3 sm:grid-cols-2">{RIDGE_ADVANCED.map(field)}</div></details>
    {warnings.length > 0 && <Notice tone="caution" title="Comprueba la coherencia de las entradas"><ul className="list-disc pl-4">{warnings.slice(0, 6).map((warning) => <li key={warning}>{warning}</li>)}</ul>{warnings.length > 6 && <p>Hay {warnings.length - 6} advertencias adicionales.</p>}</Notice>}
  </div>;
}
