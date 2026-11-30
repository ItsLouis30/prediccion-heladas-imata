import { lazy, Suspense } from "react";
import { CircleCheckBig, CircleX, ChevronDown, Layers3, Snowflake, Thermometer, ThermometerSun } from "lucide-react";
import { AssistantPanel } from "@/features/assistant/AssistantPanel";
import { Reveal } from "@/components/common/Reveal";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatDate, formatNumber, formatProbability } from "@/lib/format";
import type { AssistantContext, MultimodelOut } from "@/services/api-types";
import { interpretMultimodel } from "./interpretation";

const MultimodelExplanation = lazy(() => import("@/features/explainability/MultimodelExplanation").then((module) => ({ default: module.MultimodelExplanation })));

export function MultimodelResult({ data, context }: { data: MultimodelOut; context?: AssistantContext }) {
  const explanation = interpretMultimodel(data);
  const observed = data.observed_target_min_c;
  const frost = data.logistic.frost_class === 1;
  const coldEstimate = data.ridge.prediction_c <= 0;
  const crossesZero = data.ridge.lower_c <= 0 && data.ridge.upper_c > 0;
  const temperaturePosition = (value: number) => Math.max(0, Math.min(100, (value + 20) / 30 * 100));

  return <div className="space-y-5" aria-live="polite">
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-ink-soft">{data.target_date ? <>Resultado para <strong className="text-ink">{formatDate(data.target_date, "medium")}</strong></> : <strong className="text-ink">Simulación manual para el día siguiente</strong>}</p><Badge tone={explanation.disagree ? "amber" : "neutral"}>{explanation.disagree ? "Los modelos discrepan" : "Los modelos coinciden"}</Badge></div>

    <div className="grid gap-4 lg:grid-cols-2">
      <Reveal>
        <Card className={cn("h-full overflow-hidden border-2", frost ? "border-coral/45 bg-gradient-to-br from-white via-coral-soft/35 to-coral-soft/70" : "border-green-ink/25 bg-gradient-to-br from-white via-green-soft/30 to-green-soft/60")}>
          <div className="flex items-start justify-between gap-3"><div><p className={cn("text-sm font-medium", frost ? "text-coral-ink" : "text-green-ink")}>Clasificación · modelo oficial</p><h2 className="mt-1 font-display text-2xl font-semibold text-ink">{frost ? "Helada estimada" : "No se estima helada"}</h2></div><span className={cn("grid size-14 place-items-center rounded-2xl", frost ? "bg-coral text-white" : "bg-green-ink text-white")}>{frost ? <Snowflake className="size-8" aria-hidden /> : <CircleCheckBig className="size-8" aria-hidden />}</span></div>
          <p className={cn("mt-5 font-display text-6xl font-semibold tabular", frost ? "text-coral-ink" : "text-green-ink")}>{formatProbability(data.logistic.frost_probability)}</p><p className="mt-1 text-sm text-ink-soft">Probabilidad estimada de helada</p>
          <div className={cn("mt-5 h-3 overflow-hidden rounded-full", frost ? "bg-coral-soft" : "bg-green-soft")} role="img" aria-label={`Probabilidad de helada: ${formatProbability(data.logistic.frost_probability)}`}><div className={cn("h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none", frost ? "bg-coral" : "bg-green-ink")} style={{ width: `${Math.max(0, Math.min(data.logistic.frost_probability * 100, 100))}%` }} /></div>
          <div className="mt-4 flex flex-wrap items-center gap-2"><Badge tone={frost ? "coral" : "green"}>{frost ? "Clasificación: helada" : "Clasificación: sin helada"}</Badge><Badge tone="outline">Umbral: {formatProbability(data.logistic.threshold, 0)}</Badge></div><p className="mt-3 text-xs text-ink-muted">El color representa la clase calculada, no un nivel oficial de peligro ni la intensidad del evento.</p>
        </Card>
      </Reveal>

      <Reveal delay={0.06}>
        <Card className={cn("h-full border-2 bg-gradient-to-br from-white", coldEstimate ? "border-sky/45 to-ice" : "border-amber-ink/25 to-amber-soft/45")}>
          <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-medium text-deep">Temperatura · Ridge experimental</p><h2 className="mt-1 font-display text-2xl font-semibold text-ink">Mínima estimada</h2></div><span className={cn("grid size-14 place-items-center rounded-2xl text-white", coldEstimate ? "bg-deep" : "bg-amber-ink")}>{coldEstimate ? <Thermometer className="size-8" aria-hidden /> : <ThermometerSun className="size-8" aria-hidden />}</span></div>
          <p className={cn("mt-5 font-display text-6xl font-semibold tabular", coldEstimate ? "text-deep" : "text-amber-ink")}>{formatNumber(data.ridge.prediction_c)} <span className="text-3xl">°C</span></p><p className="mt-1 text-sm text-ink-soft">Mínima horaria estimada para el día siguiente</p>
          <div className="mt-5" role="img" aria-label={`Temperatura estimada ${formatNumber(data.ridge.prediction_c)} grados Celsius; intervalo de ${formatNumber(data.ridge.lower_c)} a ${formatNumber(data.ridge.upper_c)} grados Celsius`}><div className="relative h-4 rounded-full bg-ice"><span className="absolute top-0 h-4 rounded-full bg-sky/60 transition-all duration-500 motion-reduce:transition-none" style={{ left: `${temperaturePosition(data.ridge.lower_c)}%`, width: `${Math.max(1, temperaturePosition(data.ridge.upper_c) - temperaturePosition(data.ridge.lower_c))}%` }} /><span className="absolute -top-1 h-6 w-2 -translate-x-1/2 rounded-full bg-deep transition-[left] duration-500 motion-reduce:transition-none" style={{ left: `${temperaturePosition(data.ridge.prediction_c)}%` }} /><span className="absolute -top-1 h-6 w-0.5 -translate-x-1/2 bg-coral" style={{ left: `${temperaturePosition(0)}%` }} /></div><div className="relative mt-2 h-4 text-[10px] text-ink-muted"><span className="absolute left-0">−20 °C</span><span className="absolute -translate-x-1/2 font-semibold text-coral-ink" style={{ left: `${temperaturePosition(0)}%` }}>0 °C · congelación</span><span className="absolute right-0">+10 °C</span></div></div>
          <div className={cn("mt-5 rounded-xl border px-4 py-3", crossesZero ? "border-amber-ink/30 bg-amber-soft/45" : "border-sky/30 bg-white")}><p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Intervalo empírico</p><p className="mt-1 font-display text-2xl font-semibold tabular text-deep">{explanation.interval}</p>{crossesZero && <p className="mt-1 text-xs font-medium text-amber-ink">El intervalo atraviesa 0 °C: contempla resultados a ambos lados del umbral de helada.</p>}</div><p className="mt-2 text-xs text-ink-muted">Calibrado antes de 2023; su cobertura futura no está garantizada.</p>
        </Card>
      </Reveal>
    </div>

    <Card className={cn("border-l-4", explanation.disagree ? "border-l-amber-ink" : "border-l-sky-strong")}><CardHeader><div><CardTitle className="flex items-center gap-2"><Layers3 className="size-5 text-sky-strong" aria-hidden /> Lectura conjunta</CardTitle><CardDescription>Los modelos responden preguntas diferentes: probabilidad de helada y temperatura mínima.</CardDescription></div><Badge tone={explanation.disagree ? "amber" : "neutral"}>{explanation.disagree ? <><CircleX aria-hidden /> Discrepancia transparente</> : <><CircleCheckBig aria-hidden /> Coincidencia</>}</Badge></CardHeader><p className="text-sm leading-relaxed text-ink">{explanation.headline}</p><p className={cn("mt-3 rounded-xl p-3 text-sm", explanation.disagree ? "bg-amber-soft text-amber-ink" : "bg-ice/70 text-ink-soft")}>{explanation.agreement}</p>{data.emission_date && <div className="mt-4 border-t border-line pt-4"><p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Comparación histórica</p><p className="mt-2 text-sm text-ink-soft">{explanation.comparison}</p>{observed !== null && <div className="mt-3 flex flex-wrap gap-2 text-xs"><Badge tone={observed <= 0 ? "frost" : "outline"}>{observed <= 0 ? "Helada registrada" : "Sin helada registrada"}</Badge><Badge tone="outline">Mínima observada {formatNumber(observed)} °C</Badge></div>}</div>}</Card>

    <Reveal delay={0.1}><Suspense fallback={<div className="card-surface p-6 text-sm text-ink-muted" role="status">Preparando gráficos de explicabilidad…</div>}><MultimodelExplanation logistic={data.logistic} ridge={data.ridge} /></Suspense></Reveal>
    {context && <Reveal delay={0.14}><AssistantPanel context={context} /></Reveal>}
    <Reveal delay={0.18}><details className="card-surface group p-5 sm:p-6"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-display font-semibold text-ink transition-colors hover:text-deep [&::-webkit-details-marker]:hidden">Alcance y limitaciones<ChevronDown className="size-4 text-deep transition-transform group-open:rotate-180" aria-hidden /></summary><ul className="mt-4 space-y-2 border-t border-line pt-4 text-sm text-ink-soft"><li>{data.emission_date ? "Inferencia histórica; la observación de t+1 se muestra solo para contrastar." : "Simulación manual; no existe observación futura asociada."}</li><li>Zona horaria y latencia de la fuente sin confirmar; no es una alerta operativa.</li>{data.limitations.map((item) => <li key={item}>• {item}</li>)}</ul></details></Reveal>
  </div>;
}
