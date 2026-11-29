import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Play } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingState } from "@/components/common/LoadingState";
import { ErrorState } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MultimodelResult } from "@/features/multimodel/MultimodelResult";
import runs from "@/lib/demo-runs.json";
import { RIDGE_NAMES } from "@/lib/ridge-features";
import { formatNumber, formatProbability } from "@/lib/format";
import { api } from "@/services/api-client";
import type { RidgeFeaturesIn } from "@/services/api-types";
import { RidgeFeatureEditor } from "@/features/prediction/RidgeFeatureEditor";

function inputsFromResult(data: Awaited<ReturnType<typeof api.multimodelHistorical>>): RidgeFeaturesIn {
  const byName = Object.fromEntries(data.ridge.features.map((item) => [item.name, item.input_value]));
  return Object.fromEntries(RIDGE_NAMES.map((name) => [name, byName[name] ?? null])) as RidgeFeaturesIn;
}

export default function ExperimentalRunsPage() {
  const [selected, setSelected] = useState(0);
  const [features, setFeatures] = useState<RidgeFeaturesIn | null>(null);
  const [shown, setShown] = useState(false);
  const navigate = useNavigate();
  const item = runs.cases[selected];
  const result = useQuery({ queryKey: ["demo-run", item.emission_date], queryFn: () => api.multimodelHistorical({ station: "IMATA", emission_date: item.emission_date }), staleTime: Infinity, retry: false });
  useEffect(() => { if (result.data) setFeatures(inputsFromResult(result.data)); }, [result.data]);
  const edited = features && result.data && JSON.stringify(features) !== JSON.stringify(inputsFromResult(result.data));
  const manual = useQuery({ queryKey: ["demo-run-manual", item.emission_date, features], queryFn: () => api.multimodelFeatures(features!), enabled: Boolean(shown && edited && features), staleTime: Infinity });
  const shownResult = edited ? manual.data : result.data;
  return <div className="space-y-6"><PageHeader eyebrow="Demostración académica" title="Cuatro corridas experimentales" description="Casos reales de 2019–2022 elegidos por la temperatura observada. Las cifras fuera de muestra guardadas pertenecen a folds pretest; al ejecutar, el modelo serializado puede producir valores distintos." />
    <div className="grid gap-3 md:grid-cols-4">{runs.cases.map((run, index) => <button key={run.emission_date} type="button" onClick={() => { setSelected(index); setFeatures(null); setShown(false); }} className={`rounded-2xl border p-4 text-left transition-transform hover:-translate-y-0.5 ${index === selected ? "border-sky-strong bg-ice shadow-sm" : "border-line bg-white"}`} aria-pressed={index === selected}><span className="text-xs font-semibold uppercase text-sky-strong">Corrida {run.number}</span><span className="mt-2 block font-display font-semibold text-ink">{run.name}</span><span className="mt-1 block text-xs text-ink-muted">Emisión: {run.emission_date}</span></button>)}</div>
    <Card><CardHeader><div><CardTitle>Corrida {item.number}: {item.name}</CardTitle><CardDescription>Estación SENAMHI Imata; variables hasta {item.emission_date}, objetivo observado el {item.target_date}. Procedencia: registro local y predicciones OOF documentadas.</CardDescription></div></CardHeader><div className="grid gap-3 text-sm md:grid-cols-3"><p>Observado: <strong>{formatNumber(item.observed_min_c)} °C</strong></p><p>OOF Ridge: <strong>{formatNumber(item.ridge_pred_c)} °C</strong></p><p>OOF logística: <strong>{formatProbability(item.p_logistica)}</strong></p></div>{item.observed_min_c === 0 && <p className="mt-3 text-sm text-amber-ink">Una mínima de 0,0 °C cuenta como helada por la definición ≤0 °C; este caso muestra una omisión de ambos modelos en el fold pretest.</p>}<p className="mt-3 text-xs text-ink-muted">Estas predicciones se generaron fuera de muestra en el fold {item.fold_anio}. Son distintas de la inferencia del pipeline serializado que se presenta al ejecutar.</p></Card>
    {result.isPending && <LoadingState label="Recuperando entradas históricas de esta corrida…" />}{result.isError && <ErrorState error={result.error} onRetry={() => result.refetch()} />}
    {features && <Card><CardHeader><div><CardTitle>Valores de las 21 características</CardTitle><CardDescription>Revisa o edita las entradas. Si modificas valores, el resultado pasa a ser una simulación y pierde la comparación observada.</CardDescription></div></CardHeader><RidgeFeatureEditor key={item.emission_date} value={features} initialDate={item.emission_date} onChange={(next) => { setFeatures(next); setShown(false); }} /><div className="mt-5 flex flex-wrap gap-3"><Button size="lg" onClick={() => setShown(true)}><Play className="size-4" /> Ejecutar análisis completo</Button><Button variant="outline" onClick={() => navigate("/laboratorio", { state: { features, emission_date: item.emission_date } })}>Cargar en Laboratorio <ArrowRight className="size-4" /></Button></div></Card>}
    {shown && edited && manual.isPending && <LoadingState label="Analizando escenario editado…" />}{shown && edited && manual.isError && <ErrorState error={manual.error} onRetry={() => manual.refetch()} />}
    {shown && shownResult && <><MultimodelResult data={shownResult} context={edited ? { mode: "features", features: features! } : { mode: "historical", emission_date: item.emission_date }} />{!edited && <Card><p className="text-sm text-ink-soft">Error absoluto Ridge de esta inferencia serializada: {formatNumber(Math.abs(shownResult.ridge.prediction_c - item.observed_min_c))} °C. Clase logística {shownResult.logistic.frost_class === Number(item.observed_min_c <= 0) ? "correcta" : "incorrecta"} para este caso. Son métricas individuales, no una evaluación global.</p></Card>}</>}
  </div>;
}
