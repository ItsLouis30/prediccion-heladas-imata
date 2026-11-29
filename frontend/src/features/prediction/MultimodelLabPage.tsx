import { useState } from "react";
import { useLocation } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { FlaskConical, GitCompareArrows } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MultimodelResult } from "@/features/multimodel/MultimodelResult";
import { EMPTY_RIDGE, physicalErrors } from "@/lib/ridge-features";
import { formatNumber, formatProbability } from "@/lib/format";
import { api } from "@/services/api-client";
import type { RidgeFeaturesIn } from "@/services/api-types";
import { RidgeFeatureEditor } from "./RidgeFeatureEditor";
import { AssistantPanel } from "@/features/assistant/AssistantPanel";

export default function MultimodelLabPage() {
  const location = useLocation();
  const initial = (location.state as { features?: RidgeFeaturesIn; emission_date?: string } | null)?.features;
  const initialDate = (location.state as { emission_date?: string } | null)?.emission_date ?? "";
  const [a, setA] = useState<RidgeFeaturesIn>(initial ?? EMPTY_RIDGE);
  const [b, setB] = useState<RidgeFeaturesIn>(initial ?? EMPTY_RIDGE);
  const [tab, setTab] = useState<"a" | "b">("a");
  const [submitted, setSubmitted] = useState<RidgeFeaturesIn | null>(null);
  const [compared, setCompared] = useState<{ a: RidgeFeaturesIn; b: RidgeFeaturesIn } | null>(null);
  const analysis = useMutation({ mutationFn: (features: RidgeFeaturesIn) => api.multimodelFeatures(features) });
  const comparison = useMutation({ mutationFn: async (pair: { a: RidgeFeaturesIn; b: RidgeFeaturesIn }) => {
    const [first, second] = await Promise.all([api.multimodelFeatures(pair.a), api.multimodelFeatures(pair.b)]);
    return { first, second };
  } });
  const errorsA = physicalErrors(a);
  const errorsB = physicalErrors(b);
  function analyze() { if (!errorsA.length) { setSubmitted(a); analysis.mutate(a); } }
  function compare() { if (!errorsA.length && !errorsB.length) { const pair = { a, b }; setCompared(pair); comparison.mutate(pair); } }
  return <div className="space-y-6"><PageHeader eyebrow="Laboratorio interactivo · Imata V2" title="Explora ambos modelos con un mismo escenario" description="Ajusta observaciones conocidas hasta el día de emisión. La clasificación oficial y Ridge experimental se calculan al confirmar; estas simulaciones no representan un pronóstico operativo." />
    <Card><CardHeader><div><CardTitle className="flex items-center gap-2"><FlaskConical className="size-5 text-sky-strong" /> Escenario principal</CardTitle><CardDescription>12 entradas de logística y 9 características adicionales de Ridge. Ningún ajuste del control envía una solicitud.</CardDescription></div></CardHeader><RidgeFeatureEditor value={a} onChange={setA} initialDate={initialDate} />{errorsA.length > 0 && <p className="mt-3 text-sm text-coral-ink" role="alert">{errorsA.join(" ")}</p>}<Button className="mt-5" size="lg" onClick={analyze} disabled={analysis.isPending || errorsA.length > 0}>{analysis.isPending ? "Calculando…" : "Analizar ambos modelos"}</Button></Card>
    {analysis.isError && <ErrorState error={analysis.error} onRetry={analyze} />}
    {analysis.data && submitted && <div className={JSON.stringify(a) !== JSON.stringify(submitted) ? "opacity-60" : ""}><MultimodelResult data={analysis.data} context={{ mode: "features", features: submitted }} />{JSON.stringify(a) !== JSON.stringify(submitted) && <p className="mt-2 text-sm text-amber-ink">Has cambiado las entradas: vuelve a analizar para actualizar el resultado.</p>}</div>}
    <Card id="comparar"><CardHeader><div><CardTitle className="flex items-center gap-2"><GitCompareArrows className="size-5 text-sky-strong" /> Comparación A/B de ambos modelos</CardTitle><CardDescription>Copia el escenario principal, cambia B y compara probabilidad, temperatura, intervalo y aportes XAI. Es una comparación descriptiva, no causal.</CardDescription></div><div className="flex flex-wrap gap-2"><Button size="sm" variant="soft" onClick={() => { setB({ ...a }); setTab("b"); }}>Copiar principal a B</Button><Button size="sm" variant="outline" onClick={() => { setB({ ...a }); setTab("b"); }}>Duplicar A en B</Button></div></CardHeader><div className="mb-4 flex gap-2"><Button size="sm" variant={tab === "a" ? "default" : "outline"} onClick={() => setTab("a")}>Escenario A</Button><Button size="sm" variant={tab === "b" ? "default" : "outline"} onClick={() => setTab("b")}>Escenario B</Button></div><RidgeFeatureEditor value={tab === "a" ? a : b} onChange={tab === "a" ? setA : setB} compact />{(errorsA.length > 0 || errorsB.length > 0) && <p className="mt-3 text-sm text-coral-ink" role="alert">Corrige las entradas físicamente inválidas de A o B antes de comparar.</p>}<Button className="mt-5" size="lg" onClick={compare} disabled={comparison.isPending || errorsA.length > 0 || errorsB.length > 0}>{comparison.isPending ? "Comparando…" : "Comparar A/B"}</Button></Card>
    {comparison.isError && <ErrorState error={comparison.error} onRetry={compare} />}
    {comparison.data && compared && <div className="space-y-4"><Card><CardHeader><div><CardTitle>Diferencia entre escenarios</CardTitle><CardDescription>Los dos modelos recibieron las 21 variables de cada escenario.</CardDescription></div></CardHeader><div className="grid gap-3 md:grid-cols-3"><div className="rounded-xl bg-ice p-4"><p className="text-sm text-ink-soft">Probabilidad de helada</p><p className="font-display text-xl font-semibold">{formatProbability(comparison.data.first.logistic.frost_probability)} → {formatProbability(comparison.data.second.logistic.frost_probability)}</p><p className="text-xs text-ink-muted">Δ {formatNumber((comparison.data.second.logistic.frost_probability - comparison.data.first.logistic.frost_probability) * 100)} puntos porcentuales</p></div><div className="rounded-xl bg-ice p-4"><p className="text-sm text-ink-soft">Mínima estimada</p><p className="font-display text-xl font-semibold">{formatNumber(comparison.data.first.ridge.prediction_c)} → {formatNumber(comparison.data.second.ridge.prediction_c)} °C</p><p className="text-xs text-ink-muted">Δ {formatNumber(comparison.data.second.ridge.prediction_c - comparison.data.first.ridge.prediction_c)} °C</p></div><div className="rounded-xl bg-ice p-4"><p className="text-sm text-ink-soft">Intervalos empíricos</p><p className="text-sm">A: {formatNumber(comparison.data.first.ridge.lower_c)} a {formatNumber(comparison.data.first.ridge.upper_c)} °C</p><p className="text-sm">B: {formatNumber(comparison.data.second.ridge.lower_c)} a {formatNumber(comparison.data.second.ridge.upper_c)} °C</p></div></div><details className="mt-4"><summary className="cursor-pointer text-sm font-semibold text-deep">Comparar contribuciones XAI</summary><div className="mt-3 grid gap-4 text-xs md:grid-cols-2"><div><strong>Logística · cambio en log-odds</strong><ul>{comparison.data.first.logistic.features.map((item, index) => <li key={item.name}>{item.name}: {formatNumber(comparison.data.second.logistic.features[index].contribution_log_odds - item.contribution_log_odds, 3)}</li>)}</ul></div><div><strong>Ridge · cambio en °C</strong><ul>{comparison.data.first.ridge.features.map((item, index) => <li key={item.name}>{item.name}: {formatNumber(comparison.data.second.ridge.features[index].contribution_c - item.contribution_c, 3)}</li>)}</ul></div></div></details></Card><AssistantPanel context={{ mode: "comparison", features: compared.a, scenario_b: compared.b }} /></div>}
  </div>;
}
