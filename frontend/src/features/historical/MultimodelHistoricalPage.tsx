import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CalendarSearch, DatabaseZap } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingState } from "@/components/common/LoadingState";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MultimodelResult } from "@/features/multimodel/MultimodelResult";
import { useHealth, useStation } from "@/hooks/use-api";
import { addDays, formatDate } from "@/lib/format";
import { ridgeFeatureLabel } from "@/lib/ridge-features";
import { api } from "@/services/api-client";
import { ObservationsPanel } from "./ObservationsPanel";

export default function MultimodelHistoricalPage() {
  const [date, setDate] = useState("");
  const [submitted, setSubmitted] = useState("");
  const resultRef = useRef<HTMLDivElement>(null);
  const { station } = useStation();
  const health = useHealth();
  const run = useMutation({ mutationFn: (emission_date: string) => api.multimodelHistorical({ station: "IMATA", emission_date }) });
  const first = station?.historical_start ?? "2015-01-01";
  const last = addDays(station?.historical_end ?? "2024-06-30", -1);
  const missing = health.data && (!health.data.historical_data_available || !health.data.model_loaded);
  const invalid = !date || date < first || date > last;
  useEffect(() => {
    if (!run.data || !resultRef.current) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    resultRef.current.scrollIntoView?.({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [run.data]);
  function submit(event: FormEvent) { event.preventDefault(); if (!invalid && !missing) { setSubmitted(date); run.mutate(date); } }
  return <div className="space-y-6"><PageHeader eyebrow="Predicción histórica · Imata V2" title="Dos resultados para una fecha del registro" description="El servidor reconstruye 21 características con observaciones hasta la fecha de emisión. Logística estima la probabilidad de helada y Ridge la mínima horaria del día siguiente." />
    {missing && <Card className="border-amber/40"><p className="flex items-center gap-2 text-sm text-ink-soft"><DatabaseZap className="size-4" /> El CSV histórico o un modelo no está disponible en este servidor. <Link className="text-deep underline" to="/laboratorio">Prueba el Laboratorio</Link>.</p></Card>}
    <Card><CardHeader><div><CardTitle className="flex items-center gap-2"><CalendarSearch className="size-5 text-sky-strong" /> Fecha de emisión</CardTitle><CardDescription>La fecha objetivo es el día siguiente. El servidor valida la continuidad y la cantidad de lecturas.</CardDescription></div></CardHeader><form className="flex flex-wrap items-end gap-3" onSubmit={submit}><label className="min-w-[220px] text-sm font-medium text-ink">Fecha<input type="date" min={first} max={last} value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2.5 text-ink" /></label><Button type="submit" size="lg" disabled={invalid || Boolean(missing) || run.isPending}>{run.isPending ? "Consultando…" : "Consultar ambos modelos"}</Button></form><p className="mt-3 text-xs text-ink-muted">Cobertura: {formatDate(first, "medium")} a {formatDate(station?.historical_end ?? "2024-06-30", "medium")}. Inferencia retrospectiva; zona horaria y latencia no verificadas.</p></Card>
    {run.isPending && <LoadingState label="Calculando ambas salidas históricas…" />}{run.isError && <ErrorState error={run.error} onRetry={() => run.mutate(submitted)} />}
    {run.data && <div ref={resultRef} className="soft-enter scroll-mt-5 space-y-6"><MultimodelResult data={run.data} context={{ mode: "historical", emission_date: submitted }} /><details className="card-surface p-5"><summary className="cursor-pointer font-semibold text-deep transition-colors hover:text-sky-strong">Ver las 21 características utilizadas</summary><div className="mt-4 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">{run.data.ridge.features.map((item) => <div key={item.name} className="rounded-lg bg-snow p-2"><strong>{ridgeFeatureLabel(item.name)}</strong> <span className="font-mono text-[10px] text-ink-muted">{item.name}</span>: {item.input_value === null ? "Ausente (imputado)" : item.input_value}</div>)}</div></details><Card><CardHeader><div><CardTitle>Observaciones históricas</CardTitle><CardDescription>El dato del día objetivo se usa solo para contraste, nunca como predictor.</CardDescription></div></CardHeader><ObservationsPanel emissionDate={submitted} coverageStart={first} coverageEnd={station?.historical_end ?? "2024-06-30"} /></Card></div>}
  </div>;
}
