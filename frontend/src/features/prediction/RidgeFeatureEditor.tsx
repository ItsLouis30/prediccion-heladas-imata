import { useState } from "react";
import { Notice } from "@/components/common/Notice";
import { Button } from "@/components/ui/button";
import { FEATURES } from "@/lib/features";
import { deriveFeatures, EXTRA_LABELS, featureWarnings, MEDIAN_RIDGE, RIDGE_NAMES, RIDGE_RANGES, seasonalFromDate, type RidgeName } from "@/lib/ridge-features";
import { FEATURE_NAMES, type RidgeFeaturesIn } from "@/services/api-types";

const BASE = new Set<string>(FEATURE_NAMES);
const DERIVED = new Set<RidgeName>(["tmin_mean3", "tmin_delta1", "tmin_delta2", "tmin_std3", "temp_range_t"]);
const GROUPS: Array<[string, RidgeName[]]> = [
  ["Temperatura", ["tmin_t", "tmax_t", "tmean_t", "tmin_lag1", "tmin_lag2", "tmin_lag7", "tmin_mean3"]],
  ["Humedad y lluvia", ["rh_t", "rh_lag1", "rain_t"]],
  ["Estacionalidad", ["day_sin", "day_cos"]],
  ["Características avanzadas de Ridge", RIDGE_NAMES.filter((name) => !BASE.has(name))],
];

export function RidgeFeatureEditor({ value, onChange, initialDate = "" }: { value: RidgeFeaturesIn; onChange: (next: RidgeFeaturesIn) => void; initialDate?: string; compact?: boolean }) {
  const [date, setDate] = useState(initialDate);
  const warnings = featureWarnings(value);
  const set = (name: RidgeName, next: number | null) => {
    const changed = { ...value, [name]: next };
    onChange(DERIVED.has(name) ? changed : deriveFeatures(changed));
  };
  const field = (name: RidgeName) => {
    const base = BASE.has(name);
    const meta = base ? FEATURES[name as keyof typeof FEATURES] : null;
    const [label, unit] = meta ? [meta.label, meta.unit === "adimensional" ? "" : meta.unit] : EXTRA_LABELS[name as keyof typeof EXTRA_LABELS];
    const range = RIDGE_RANGES[name];
    const min = name.startsWith("rh_") && name !== "rh_std3" ? 0 : name === "day_sin" || name === "day_cos" ? -1 : name.startsWith("rain_") || name.endsWith("std3") || name.startsWith("hourly_") || name === "temp_range_t" ? 0 : undefined;
    const max = name === "day_sin" || name === "day_cos" ? 1 : name === "rh_t" || name === "rh_lag1" ? 100 : undefined;
    const step = name.startsWith("day_") ? .0001 : .01;
    const sliderMin = Math.max(min ?? -Infinity, Math.floor(range.p01 / step) * step);
    const sliderMax = Math.min(max ?? Infinity, Math.ceil(range.p99 / step) * step);
    return <div key={name} className="rounded-xl border border-line bg-white/70 p-3">
      <div className="mb-2 flex items-start justify-between gap-2"><label htmlFor={`${name}-number`} className="text-sm font-medium text-ink">{label}</label><span className="shrink-0 text-xs text-ink-muted">{unit}</span></div>
      <div className="flex items-center gap-2"><input type="range" aria-label={`${label}, deslizador`} min={sliderMin} max={sliderMax} step={step} value={value[name] === null ? range.median : Math.min(sliderMax, Math.max(sliderMin, value[name]))} onChange={(e) => set(name, Number(e.target.value))} className="min-w-0 flex-1 accent-sky-strong" /><input id={`${name}-number`} type="number" min={min} max={max} step="any" value={value[name] === null ? "" : Number(value[name].toFixed(4))} placeholder="Sin dato" onChange={(e) => set(name, e.target.value === "" ? null : Number(e.target.value))} className="w-28 rounded-lg border border-line bg-white px-2 py-1.5 text-sm tabular text-ink" /></div>
      <p className="mt-1 text-[11px] text-ink-muted">Referencia pretest: {range.p01} a {range.p99}{unit ? ` ${unit}` : ""}{value[name] === null ? " · faltante: el modelo imputará" : ""}{DERIVED.has(name) ? " · calculable desde entradas recientes" : ""}</p>
    </div>;
  };
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end gap-3"><label className="text-sm text-ink">Fecha de emisión para estacionalidad<input type="date" value={date} onChange={(e) => { const chosen = e.target.value; setDate(chosen); const season = seasonalFromDate(chosen); if (season) onChange({ ...value, ...season }); }} className="mt-1 block rounded-xl border border-line bg-white px-3 py-2 text-ink" /></label><Button type="button" size="sm" variant="soft" onClick={() => onChange(deriveFeatures(MEDIAN_RIDGE))}>Medianas pretest</Button><Button type="button" size="sm" variant="ghost" onClick={() => { setDate(""); onChange(Object.fromEntries(RIDGE_NAMES.map((name) => [name, null])) as RidgeFeaturesIn); }}>Limpiar</Button></div>
    <p className="text-xs text-ink-muted">Los controles cubren los percentiles 1–99 del entrenamiento; el campo numérico permite otros valores plausibles. Los datos ausentes se imputan en el pipeline.</p>
    {GROUPS.map(([title, names], index) => index === 3 ? <details key={title} className="rounded-2xl border border-line p-4"><summary className="cursor-pointer font-semibold text-deep">{title} · 9 variables</summary><p className="mt-2 text-xs text-ink-muted">Las sumas de lluvia y variaciones horarias requieren observaciones previas u horarias; se dejan ausentes si no se conocen.</p><div className="mt-3 grid gap-3 sm:grid-cols-2">{names.map(field)}</div></details> : <section key={title}><h3 className="mb-2 font-semibold text-deep">{title}</h3><div className="grid gap-3 sm:grid-cols-2">{names.map(field)}</div></section>)}
    {warnings.length > 0 && <Notice tone="caution" title="Comprueba la coherencia de las entradas"><ul className="list-disc pl-4">{warnings.slice(0, 6).map((warning) => <li key={warning}>{warning}</li>)}</ul>{warnings.length > 6 && <p>Hay {warnings.length - 6} advertencias adicionales.</p>}</Notice>}
  </div>;
}
