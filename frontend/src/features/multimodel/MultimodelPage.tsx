import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, ChevronDown, Info } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingState } from "@/components/common/LoadingState";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber, formatProbability } from "@/lib/format";
import { api } from "@/services/api-client";

import { MultimodelResult } from "./MultimodelResult";

const LAST_EMISSION = "2024-06-29";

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
