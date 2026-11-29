import { ChevronDown, Layers3, Thermometer, Waves } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatNumber, formatProbability } from "@/lib/format";
import type { AssistantContext, MultimodelOut } from "@/services/api-types";
import { AssistantPanel } from "@/features/assistant/AssistantPanel";
import { interpretMultimodel } from "./interpretation";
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

