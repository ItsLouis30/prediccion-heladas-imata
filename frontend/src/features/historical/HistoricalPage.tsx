import { useId, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarCheck2, CalendarSearch, DatabaseZap, FlaskConical, Lightbulb, Loader2, Search } from "lucide-react";
import { useLastExplanation } from "@/app/explanation-context";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { InfoTip } from "@/components/common/InfoTip";
import { LoadingState } from "@/components/common/LoadingState";
import { Notice } from "@/components/common/Notice";
import { PageHeader } from "@/components/common/PageHeader";
import { ProbabilityGauge } from "@/components/common/ProbabilityGauge";
import { Reveal } from "@/components/common/Reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LocalExplanation } from "@/features/explainability/LocalExplanation";
import { STATION_ID, useExplainHistorical, useHealth, usePredictHistorical, useStation } from "@/hooks/use-api";
import { FEATURE_GROUPS, FEATURES } from "@/lib/features";
import { addDays, capitalize, formatDate, formatNumber, formatProbability } from "@/lib/format";
import { isApiError } from "@/services/api-client";
import type { ExplanationOut } from "@/services/api-types";
import { ObservationsPanel } from "./ObservationsPanel";

function FeaturesUsed({ explanation }: { explanation: ExplanationOut }) {
  const byName = Object.fromEntries(explanation.features.map((f) => [f.name, f]));
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {FEATURE_GROUPS.map((group) => (
        <div key={group.id} className="rounded-2xl border border-line bg-snow p-4">
          <p className="mb-2 font-display text-sm font-semibold text-ink">{group.title}</p>
          <dl className="space-y-1.5">
            {group.fields.map((name) => {
              const f = byName[name];
              const meta = FEATURES[name];
              return (
                <div key={name} className="flex items-baseline justify-between gap-2 text-xs">
                  <dt className="text-ink-soft">{meta.short}</dt>
                  <dd className="shrink-0 tabular font-medium text-ink">
                    {f?.input_value === null || f === undefined ? (
                      <span className="text-amber-ink" title="El modelo completó este dato con un valor de referencia">
                        No disponible
                      </span>
                    ) : (
                      `${formatNumber(f.input_value, meta.group === "temporal" ? 3 : 1)}${meta.unit === "adimensional" ? "" : ` ${meta.unit}`}`
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      ))}
    </div>
  );
}

export default function HistoricalPage() {
  const inputId = useId();
  const health = useHealth();
  const { station, isPending: stationPending } = useStation();
  const predict = usePredictHistorical();
  const explain = useExplainHistorical();
  const { setLast } = useLastExplanation();
  const [date, setDate] = useState("");
  const [submittedDate, setSubmittedDate] = useState<string | null>(null);

  const coverageStart = station?.historical_start ?? "2015-01-01";
  const coverageEnd = station?.historical_end ?? "2024-06-30";
  const lastEmission = addDays(coverageEnd, -1);
  const csvMissing = health.data ? !health.data.historical_data_available : false;
  const modelMissing = health.data ? !health.data.model_loaded : false;
  const loading = predict.isPending || explain.isPending;
  const outOfRange = date !== "" && (date < coverageStart || date > lastEmission);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!date || outOfRange) return;
    const body = { station: STATION_ID, emission_date: date };
    setSubmittedDate(date);
    predict.mutate(body);
    explain.mutate(body, {
      onSuccess: (explanation) => setLast({ origin: "historica", explanation, receivedAt: Date.now() }),
    });
  };

  const prediction = predict.data;
  const explanation = explain.data;
  const error = predict.error ?? explain.error;

  return (
    <>
      <PageHeader
        eyebrow="Predicción histórica"
        title="¿Qué habría estimado el modelo en una fecha del registro?"
        description="Elige un día del registro SENAMHI de Imata. El servidor reconstruye las 12 señales con las observaciones hasta esa fecha y el modelo estima la probabilidad de helada para el día siguiente."
      />

      {csvMissing && (
        <Reveal className="mb-5">
          <Card className="border-amber/40">
            <div className="flex flex-col gap-4 md:flex-row md:items-center">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-amber-soft text-amber-ink">
                <DatabaseZap className="size-6" aria-hidden />
              </span>
              <div className="flex-1">
                <p className="font-display text-base font-semibold text-ink">Los datos históricos no están disponibles en el servidor</p>
                <p className="mt-1 text-sm text-ink-soft">
                  El archivo CSV de SENAMHI no se encuentra en el backend, por lo que esta sección y las observaciones están deshabilitadas. El
                  Laboratorio, la explicabilidad global y la evaluación siguen funcionando.
                </p>
              </div>
              <Button asChild variant="outline">
                <Link to="/laboratorio">
                  <FlaskConical aria-hidden /> Ir al Laboratorio
                </Link>
              </Button>
            </div>
          </Card>
        </Reveal>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(300px,380px)_1fr]">
        <Reveal>
          <Card className="xl:sticky xl:top-4">
            <CardHeader className="mb-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <CalendarSearch className="size-5 text-sky-strong" aria-hidden /> Fecha de emisión
                </CardTitle>
                <CardDescription>El día con observaciones a partir del cual se estima el siguiente.</CardDescription>
              </div>
            </CardHeader>
            <form onSubmit={submit} className="space-y-4" aria-label="Consultar fecha histórica">
              <div>
                <div className="mb-1.5 flex items-center gap-1">
                  <Label htmlFor={inputId}>Fecha</Label>
                  <InfoTip>
                    La fecha debe tener al menos 20 lecturas horarias de temperatura válidas. El servidor comprueba la elegibilidad: un día del
                    calendario puede no tener datos suficientes.
                  </InfoTip>
                </div>
                <Input
                  id={inputId}
                  type="date"
                  value={date}
                  min={coverageStart}
                  max={lastEmission}
                  onChange={(e) => setDate(e.target.value)}
                  disabled={csvMissing || stationPending}
                  aria-invalid={outOfRange || undefined}
                  aria-describedby={`${inputId}-help`}
                  required
                />
                <p id={`${inputId}-help`} className={outOfRange ? "mt-1.5 text-xs text-coral-ink" : "mt-1.5 text-xs text-ink-muted"}>
                  {outOfRange
                    ? `Elige una fecha entre ${formatDate(coverageStart, "medium")} y ${formatDate(lastEmission, "medium")}.`
                    : `Cobertura: ${formatDate(coverageStart, "medium")} – ${formatDate(coverageEnd, "medium")}. Última fecha de emisión: ${formatDate(lastEmission, "medium")}.`}
                </p>
              </div>
              <Button type="submit" className="w-full" size="lg" disabled={!date || outOfRange || loading || csvMissing || modelMissing}>
                {loading ? <Loader2 className="animate-spin" aria-hidden /> : <Search aria-hidden />}
                {loading ? "Consultando registros…" : "Consultar predicción"}
              </Button>
              {loading && <p className="text-center text-xs text-ink-muted">Leer el archivo histórico puede tardar algunos segundos.</p>}
            </form>
            <Notice tone="scope" className="mt-5">
              Inferencia retrospectiva sobre registros pasados. No es un pronóstico actual ni una alerta oficial.
            </Notice>
          </Card>
        </Reveal>

        <div className="min-w-0 space-y-5" aria-live="polite" aria-busy={loading}>
          {error && !loading && (
            <ErrorState
              error={error}
              title={isApiError(error) && error.kind === "validation" ? "Esta fecha no es elegible: elige otra" : undefined}
              onRetry={() => submittedDate && (predict.mutate({ station: STATION_ID, emission_date: submittedDate }), explain.mutate({ station: STATION_ID, emission_date: submittedDate }))}
            />
          )}

          {loading && !prediction && (
            <Card>
              <LoadingState rows={5} label="Consultando la predicción histórica" />
            </Card>
          )}

          {!prediction && !loading && !error && (
            <EmptyState
              icon={csvMissing ? DatabaseZap : CalendarCheck2}
              title={csvMissing ? "Consulta histórica no disponible" : "Elige una fecha para empezar"}
              description={
                csvMissing
                  ? "Cuando el servidor disponga del archivo SENAMHI podrás consultar aquí la probabilidad estimada, las señales usadas, su explicación y las observaciones."
                  : "Verás la probabilidad estimada para el día siguiente, las señales que usó el modelo, su explicación y las observaciones registradas alrededor de esa fecha."
              }
              className="min-h-72 bg-white"
            />
          )}

          {prediction && (
            <Reveal>
              <Card className={loading ? "opacity-60 transition-opacity" : undefined}>
                <div className="grid gap-6 lg:grid-cols-[auto_1fr] lg:items-center">
                  <ProbabilityGauge probability={prediction.frost_probability} threshold={prediction.threshold} frostClass={prediction.frost_class} />
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="rounded-2xl bg-snow px-4 py-3">
                        <p className="text-xs text-ink-muted">Fecha de emisión (t)</p>
                        <p className="font-medium text-ink">{capitalize(formatDate(prediction.emission_date))}</p>
                      </div>
                      <ArrowRight className="size-5 text-ink-muted" aria-hidden />
                      <div className="rounded-2xl bg-ice px-4 py-3">
                        <p className="text-xs text-ink-muted">Fecha objetivo (t + 1)</p>
                        <p className="font-medium text-ink">{capitalize(formatDate(prediction.target_date))}</p>
                      </div>
                    </div>
                    <p className="text-sm text-ink-soft">
                      Con las observaciones hasta el {formatDate(prediction.emission_date, "medium")}, el modelo estimó una probabilidad de{" "}
                      <strong className="text-ink">{formatProbability(prediction.frost_probability)}</strong> de que alguna lectura horaria del día
                      siguiente llegara a 0 °C o menos.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone="outline">Estación {prediction.station}</Badge>
                      <Badge tone="outline">
                        {prediction.model.replace("_", " ")} v{prediction.model_version}
                      </Badge>
                      <Badge tone="outline">{prediction.source}</Badge>
                    </div>
                    <details className="text-xs text-ink-muted">
                      <summary className="cursor-pointer font-medium text-ink-soft">Alcance y limitaciones de este resultado</summary>
                      <p className="mt-2">{prediction.scope}</p>
                      <ul className="mt-1 list-disc pl-4">
                        {prediction.limitations.map((l) => (
                          <li key={l}>{capitalize(l)}</li>
                        ))}
                      </ul>
                    </details>
                  </div>
                </div>
              </Card>
            </Reveal>
          )}

          {explanation && (
            <Reveal delay={0.05}>
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Señales que usó el modelo</CardTitle>
                    <CardDescription>Construidas por el servidor a partir de las observaciones hasta la fecha de emisión.</CardDescription>
                  </div>
                </CardHeader>
                <FeaturesUsed explanation={explanation} />
              </Card>
            </Reveal>
          )}

          {explanation && (
            <Reveal delay={0.1}>
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Lightbulb className="size-5 text-sky-strong" aria-hidden /> Por qué el modelo dio este resultado
                    </CardTitle>
                    <CardDescription>Descomposición exacta del logit para esta fecha.</CardDescription>
                  </div>
                </CardHeader>
                <LocalExplanation explanation={explanation} />
              </Card>
            </Reveal>
          )}

          {submittedDate && prediction && !csvMissing && (
            <Reveal delay={0.15}>
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Observaciones registradas</CardTitle>
                    <CardDescription>
                      Lecturas SENAMHI alrededor de la fecha consultada. La fecha objetivo se resalta como registro histórico de contexto; el modelo
                      no la utilizó.
                    </CardDescription>
                  </div>
                </CardHeader>
                <ObservationsPanel emissionDate={submittedDate} coverageStart={coverageStart} coverageEnd={coverageEnd} />
              </Card>
            </Reveal>
          )}
        </div>
      </div>
    </>
  );
}
