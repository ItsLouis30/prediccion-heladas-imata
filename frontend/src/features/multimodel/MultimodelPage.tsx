import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, ChevronDown, Info, Layers3, Thermometer, Waves } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingState } from "@/components/common/LoadingState";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatNumber, formatProbability } from "@/lib/format";
import { api } from "@/services/api-client";
import type { MultimodelOut } from "@/services/api-types";
import type { AssistantContext } from "@/services/api-types";
import { AssistantPanel } from "@/features/assistant/AssistantPanel";
import { interpretMultimodel } from "./interpretation";

const LAST_EMISSION = "2024-06-29";

export function MultimodelResult({ data, context }: { data: MultimodelOut; context?: AssistantContext }) {
  const explanation = interpretMultimodel(data);
  const observed = data.observed_target_min_c;
  const temperaturePosition = (value: number) => Math.max(0, Math.min(100, (value + 20) / 30 * 100));
  return <div className="space-y-5" aria-live="polite">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-ink-soft">{data.target_date ? <>Resultado para <strong className="text-ink">{formatDate(data.target_date, "medium")}</strong></> : <strong className="text-ink">Simulación manual para el día siguiente</strong>}</p>
      <Badge tone={explanation.disagree ? "amber" : "neutral"}>{explanation.disagree ? "Los modelos discrepan" : "Los modelos coinciden"}</Badge>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="border-sky/40 bg-gradient-to-br from-white to-ice/70">
        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-deep"><Waves className="size-4" aria-hidden /> Clasificación · modelo oficial</div>
        <p className="font-display text-4xl font-semibold tabular text-ink">{formatProbability(data.logistic.frost_probability)}</p>
        <p className="mt-1 text-sm text-ink-soft">Probabilidad estimada de helada</p>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-frost" role="img" aria-label={`Probabilidad de helada: ${formatProbability(data.logistic.frost_probability)}`}>
          <div className="h-full rounded-full bg-deep transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.max(0, Math.min(data.logistic.frost_probability * 100, 100))}%` }} />
        </div>
        <p className="mt-3 text-sm font-medium text-deep">Clase: {data.logistic.frost_class === 1 ? "helada" : "sin helada"} · umbral {formatProbability(data.logistic.threshold, 0)}</p>
      </Card>
      <Card className="border-sky/40 bg-gradient-to-br from-white to-snow">
        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-deep"><Thermometer className="size-4" aria-hidden /> Temperatura · Ridge experimental</div>
        <p className="font-display text-4xl font-semibold tabular text-ink">{formatNumber(data.ridge.prediction_c)} <span className="text-2xl">°C</span></p>
        <p className="mt-1 text-sm text-ink-soft">Mínima horaria estimada para el día siguiente</p>
        <div className="mt-4" role="img" aria-label={`Temperatura estimada ${formatNumber(data.ridge.prediction_c)} grados Celsius; intervalo de ${formatNumber(data.ridge.lower_c)} a ${formatNumber(data.ridge.upper_c)} grados Celsius`}><div className="relative h-3 rounded-full bg-ice"><span className="absolute top-0 h-3 rounded-full bg-sky/60 transition-all duration-500 motion-reduce:transition-none" style={{ left: `${temperaturePosition(data.ridge.lower_c)}%`, width: `${Math.max(1, temperaturePosition(data.ridge.upper_c) - temperaturePosition(data.ridge.lower_c))}%` }} /><span className="absolute -top-1 h-5 w-1.5 rounded-full bg-deep transition-[left] duration-500 motion-reduce:transition-none" style={{ left: `${temperaturePosition(data.ridge.prediction_c)}%` }} /><span className="absolute -top-1 h-5 w-px bg-coral" style={{ left: `${temperaturePosition(0)}%` }} /></div><div className="mt-1 flex justify-between text-[10px] text-ink-muted"><span>−20 °C</span><span>0 °C</span><span>+10 °C</span></div></div>
        <div className="mt-5 rounded-xl border border-line bg-white px-4 py-3"><p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Intervalo empírico</p><p className="mt-1 font-display text-lg font-medium tabular text-deep">{explanation.interval}</p></div>
        <p className="mt-2 text-xs text-ink-muted">Calibrado antes de 2023; su cobertura futura no está garantizada.</p>
      </Card>
    </div>
    <Card>
      <CardHeader><div><CardTitle className="flex items-center gap-2"><Layers3 className="size-5 text-sky-strong" aria-hidden /> Lectura conjunta</CardTitle><CardDescription>Interpretación determinista construida solo con la respuesta de la API.</CardDescription></div></CardHeader>
      <p className="text-sm leading-relaxed text-ink">{explanation.headline}</p>
      <p className="mt-3 rounded-xl bg-ice/60 p-3 text-sm text-ink-soft">{explanation.agreement}</p>
      <div className="mt-4 border-t border-line pt-4"><p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Comparación histórica</p><p className="mt-2 text-sm text-ink-soft">{explanation.comparison}</p>{observed !== null && <div className="mt-3 flex flex-wrap gap-2 text-xs"><Badge tone={observed <= 0 ? "frost" : "outline"}>Observación: {observed <= 0 ? "helada" : "sin helada"}</Badge><Badge tone="outline">Mínima observada {formatNumber(observed)} °C</Badge></div>}</div>
    </Card>
    <details className="card-surface group p-5 sm:p-6"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-display font-semibold text-ink [&::-webkit-details-marker]:hidden">¿Cómo se explica cada resultado?<ChevronDown className="size-4 text-deep transition-transform group-open:rotate-180" aria-hidden /></summary><div className="mt-4 grid gap-4 border-t border-line pt-4 md:grid-cols-2"><div><p className="font-medium text-deep">Regresión logística</p><p className="mt-1 text-sm text-ink-soft">{explanation.xaiLogistic ?? "La API no devolvió aportes individuales."}</p><p className="mt-2 text-xs text-ink-muted">Aportes en log-odds, no en puntos porcentuales.</p></div><div><p className="font-medium text-deep">Ridge</p><p className="mt-1 text-sm text-ink-soft">{explanation.xaiRidge ?? "La API no devolvió aportes individuales."}</p><p className="mt-2 text-xs text-ink-muted">Aportes en °C respecto al intercepto.</p></div></div>{(data.logistic.imputed_features.length > 0 || data.ridge.imputed_features.length > 0) && <p className="mt-4 text-xs text-amber-ink">Valores ausentes completados con medianas del entrenamiento: {Array.from(new Set([...data.logistic.imputed_features, ...data.ridge.imputed_features])).join(", ")}.</p>}<p className="mt-3 text-xs text-ink-muted">Estos aportes describen el cálculo. No demuestran causas meteorológicas.</p></details>
    {context && <AssistantPanel context={context} />}
    <details className="card-surface group p-5 sm:p-6"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-display font-semibold text-ink [&::-webkit-details-marker]:hidden">Alcance y limitaciones<ChevronDown className="size-4 text-deep transition-transform group-open:rotate-180" aria-hidden /></summary><ul className="mt-4 space-y-2 border-t border-line pt-4 text-sm text-ink-soft"><li>{data.emission_date ? "Inferencia histórica; la observación de t+1 se muestra solo para contrastar." : "Simulación manual; no existe observación futura asociada."}</li><li>Zona horaria y latencia de la fuente sin confirmar; no es una alerta operativa.</li>{data.limitations.map((item) => <li key={item}>• {item}</li>)}</ul></details>
  </div>;
}

export default function MultimodelPage() {
  const [date, setDate] = useState("2022-08-15");
  const historical = useMutation({ mutationFn: (emissionDate: string) => api.multimodelHistorical({ station: "IMATA", emission_date: emissionDate }) });
  const oof = useQuery({ queryKey: ["multimodel-oof"], queryFn: ({ signal }) => api.multimodelOOF(0, 12, signal), staleTime: 60_000 });
  const metrics = useQuery({ queryKey: ["multimodel-official-metrics"], queryFn: ({ signal }) => api.metrics(signal), staleTime: 60_000 });
  const official = metrics.data?.results.find((row) => row.modelo === "logistica");
  const invalidDate = date < "2015-01-01" || date > LAST_EMISSION;
  function submit(event: FormEvent) { event.preventDefault(); if (!invalidDate) historical.mutate(date); }
  return <div className="space-y-6">
    <PageHeader eyebrow="Imata · Multimodelo V2" title="Dos perspectivas para una misma fecha" description="El clasificador estima la probabilidad de helada; Ridge estima la temperatura mínima. Ambas salidas se muestran sin alterar sus predicciones." />
    <Card className="bg-gradient-to-r from-white via-snow to-ice/70"><CardHeader><div><CardTitle className="flex items-center gap-2"><CalendarDays className="size-5 text-sky-strong" aria-hidden /> Explorar una fecha del registro</CardTitle><CardDescription>Entradas calculadas con observaciones hasta ese día. La comparación posterior es histórica.</CardDescription></div><Badge tone="outline">Imata · Arequipa</Badge></CardHeader><form onSubmit={submit} className="flex flex-wrap items-end gap-3"><label className="min-w-[220px] text-sm font-medium text-ink">Fecha de emisión<input className="mt-2 block w-full rounded-xl border border-line bg-white px-3 py-2.5 text-ink" type="date" min="2015-01-01" max={LAST_EMISSION} value={date} onChange={(event) => { setDate(event.target.value); historical.reset(); }} /></label><Button type="submit" disabled={historical.isPending || invalidDate || !date}>Consultar resultados <ArrowRight className="size-4" aria-hidden /></Button></form>{invalidDate && <p className="mt-2 text-xs text-coral-ink">Elige una fecha entre 2015-01-01 y {LAST_EMISSION}.</p>}</Card>
    {historical.isPending && <LoadingState label="Calculando las dos salidas históricas…" />}
    {historical.isError && <ErrorState error={historical.error} onRetry={() => historical.mutate(date)} />}
    {historical.data && <MultimodelResult data={historical.data} context={{ mode: "historical", emission_date: date }} />}
    <Card><CardHeader><div><CardTitle>Evidencia de evaluación</CardTitle><CardDescription>Cada modelo tiene objetivo y periodo propios. Sus métricas no se comparan entre sí.</CardDescription></div></CardHeader><div className="grid gap-4 md:grid-cols-2"><div className="rounded-2xl border border-line bg-snow p-4"><p className="text-sm font-semibold text-deep">Clasificador oficial · test final 2023–2024</p>{official ? <><p className="mt-3 font-display text-2xl font-semibold tabular">{formatNumber(official.balanced_accuracy, 3)} <span className="text-sm font-normal">balanced accuracy</span></p><p className="mt-1 text-sm text-ink-soft">Brier {formatNumber(official.brier, 3)} · {official.n_test} casos elegibles</p></> : <p className="mt-3 text-sm text-ink-muted">{metrics.isPending ? "Cargando métricas de la API…" : "Métricas no disponibles."}</p>}<p className="mt-3 text-xs text-ink-muted">Métricas guardadas del único test, servidas por la API V1.</p></div><div className="rounded-2xl border border-line bg-snow p-4"><p className="text-sm font-semibold text-deep">Ridge experimental · validación 2019–2022</p><p className="mt-3 font-display text-2xl font-semibold tabular">1,296 °C <span className="text-sm font-normal">MAE media</span></p><p className="mt-1 text-sm text-ink-soft">Persistencia: 1,540 °C · cobertura empírica media: 89,55 %</p><p className="mt-3 text-xs text-ink-muted">Resultados documentados de cuatro folds pretest; Ridge no tiene test final independiente.</p></div></div><p className="mt-4 flex items-start gap-2 text-xs text-ink-muted"><Info className="mt-0.5 size-4 shrink-0" aria-hidden /> La cobertura empírica no garantiza cobertura futura. Clasificación y error en °C son tareas distintas.</p></Card>
    <details className="card-surface group p-5 sm:p-6"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-display font-semibold text-ink [&::-webkit-details-marker]:hidden">Explorar casos de validación pretest<ChevronDown className="size-4 text-deep transition-transform group-open:rotate-180" aria-hidden /></summary><p className="mt-3 text-sm text-ink-soft">Doce ejemplos fuera de muestra de 2019–2022. No contienen el test final.</p>{oof.isPending ? <LoadingState label="Cargando ejemplos…" /> : oof.isError ? <ErrorState error={oof.error} onRetry={() => oof.refetch()} /> : <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-line text-ink-muted"><th className="p-2">Fecha objetivo</th><th className="p-2">Observado</th><th className="p-2">Ridge</th><th className="p-2">Intervalo</th><th className="p-2">P(helada)</th></tr></thead><tbody>{oof.data?.items.map((row) => <tr key={`${row.fold_anio}-${row.target_date}`} className="border-b border-line/70"><td className="p-2">{row.target_date}</td><td className="p-2 tabular">{formatNumber(row.observed_min_c)} °C</td><td className="p-2 tabular">{formatNumber(row.ridge_pred_c)} °C</td><td className="p-2 tabular">{formatNumber(row.ridge_lower_c)} a {formatNumber(row.ridge_upper_c)} °C</td><td className="p-2 tabular">{formatProbability(row.p_logistica)}</td></tr>)}</tbody></table></div>}</details>
  </div>;
}
