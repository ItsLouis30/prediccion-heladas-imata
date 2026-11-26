import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { BookOpenCheck, Eraser, FlaskConical, Lightbulb, Loader2, Sigma, Sparkles } from "lucide-react";
import { useLastExplanation } from "@/app/explanation-context";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { InfoTip } from "@/components/common/InfoTip";
import { Notice } from "@/components/common/Notice";
import { PageHeader } from "@/components/common/PageHeader";
import { ProbabilityGauge } from "@/components/common/ProbabilityGauge";
import { Reveal } from "@/components/common/Reveal";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useExplainFeatures, useGlobalExplanation, useHealth, usePredictFeatures } from "@/hooks/use-api";
import {
  DOCUMENTED_EXAMPLE,
  coherenceHints,
  emptyFeatureValues,
  featureFormSchema,
  fromFeaturesIn,
  serverFieldErrors,
  toFeaturesIn,
  type FeatureFormValues,
} from "@/lib/feature-schema";
import { isApiError } from "@/services/api-client";
import type { FeatureName, FeaturesIn } from "@/services/api-types";
import { LocalExplanation } from "@/features/explainability/LocalExplanation";
import { ScenarioComparison } from "@/features/scenarios/ScenarioComparison";
import { FeatureFields, emptyFieldsNote } from "./FeatureFields";

type Preset = "ejemplo" | "medianas" | null;

export default function PredictionPage() {
  const health = useHealth();
  const globalExplanation = useGlobalExplanation();
  const predict = usePredictFeatures();
  const explain = useExplainFeatures();
  const { setLast } = useLastExplanation();
  const [submitted, setSubmitted] = useState<FeaturesIn | null>(null);
  const [preset, setPreset] = useState<Preset>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const form = useForm<FeatureFormValues>({
    resolver: zodResolver(featureFormSchema),
    defaultValues: emptyFeatureValues(),
    mode: "onBlur",
  });
  const values = useWatch({ control: form.control }) as FeatureFormValues;
  const current = toFeaturesIn(values);
  const emptyCount = Object.values(current).filter((v) => v === null).length;
  const hints = coherenceHints(current);
  const modelUnavailable = health.data ? !health.data.model_loaded : false;
  const isLoading = predict.isPending || explain.isPending;
  const isStale = submitted !== null && JSON.stringify(submitted) !== JSON.stringify(current);
  const error = predict.error ?? explain.error;
  const serverErrors: Partial<Record<FeatureName, string>> =
    isApiError(error) && error.kind === "validation" ? serverFieldErrors(error.issues) : {};

  const onSubmit = form.handleSubmit((formValues) => {
    const body = toFeaturesIn(formValues);
    setSubmitted(body);
    predict.mutate(body);
    explain.mutate(body, {
      onSuccess: (explanation) => setLast({ origin: "laboratorio", explanation, input: body, receivedAt: Date.now() }),
    });
  });

  useEffect(() => {
    if (predict.isSuccess && window.matchMedia("(max-width: 1279px)").matches) {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [predict.isSuccess, predict.data]);

  const loadValues = (features: Partial<FeaturesIn>, kind: Preset) => {
    form.reset(fromFeaturesIn(features));
    setPreset(kind);
  };

  const medians = globalExplanation.data
    ? (Object.fromEntries(globalExplanation.data.features.map((f) => [f.name, f.imputer_median])) as FeaturesIn)
    : null;

  return (
    <>
      <PageHeader
        eyebrow="Laboratorio interactivo"
        title="Simula condiciones y observa cómo responde el modelo"
        description="Ingresa las 12 señales meteorológicas que usa el modelo y obtén la probabilidad de helada para el día siguiente, junto con los factores que la explican. Debajo puedes comparar dos escenarios."
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)]">
        <Reveal>
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FlaskConical className="size-5 text-sky-strong" aria-hidden /> Condiciones del día de emisión
                </CardTitle>
                <CardDescription>Deja vacío un campo si no conoces el dato: se enviará como «dato no disponible».</CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="soft" onClick={() => loadValues(DOCUMENTED_EXAMPLE, "ejemplo")}>
                  <BookOpenCheck aria-hidden /> Ejemplo documentado
                </Button>
                <Button type="button" size="sm" variant="soft" disabled={!medians} onClick={() => medians && loadValues(medians, "medianas")}>
                  <Sigma aria-hidden /> Valores de referencia
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => loadValues({}, null)}>
                  <Eraser aria-hidden /> Limpiar
                </Button>
              </div>
            </CardHeader>

            {preset === "ejemplo" && (
              <Notice className="mb-4">
                Escenario ilustrativo publicado en la guía de explicabilidad del proyecto. Es una simulación, no una observación registrada.
              </Notice>
            )}
            {preset === "medianas" && (
              <Notice className="mb-4">
                Medianas del conjunto de entrenamiento 2015–2022 que el modelo usa para completar datos ausentes. Sirven como punto de partida
                neutral, no representan un día real.
              </Notice>
            )}

            <form onSubmit={onSubmit} noValidate aria-label="Formulario de 12 características">
              <FeatureFields
                register={form.register}
                setValue={form.setValue}
                errors={form.formState.errors}
                serverErrors={serverErrors}
                disabled={isLoading}
              />

              {hints.length > 0 && (
                <Notice tone="caution" title="Revisión de coherencia" className="mt-4">
                  <ul className="list-disc space-y-0.5 pl-4">
                    {hints.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                  <p className="mt-1">Puedes continuar: el modelo acepta la combinación, pero el resultado puede no corresponder a un día plausible.</p>
                </Notice>
              )}

              <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-ink-muted" aria-live="polite">
                  {emptyFieldsNote(emptyCount)}
                </p>
                <Button type="submit" size="lg" disabled={isLoading || modelUnavailable} className="sm:min-w-56">
                  {isLoading ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
                  {isLoading ? "Calculando…" : "Calcular probabilidad"}
                </Button>
              </div>
              {modelUnavailable && (
                <p className="mt-2 text-right text-xs text-coral-ink">El modelo no está cargado en el servidor; la predicción está deshabilitada.</p>
              )}
            </form>
          </Card>
        </Reveal>

        <Reveal delay={0.08}>
          <div ref={resultRef} className="scroll-mt-4 space-y-4 xl:sticky xl:top-4">
            <Card aria-live="polite" aria-busy={isLoading}>
              <CardHeader className="mb-2">
                <div>
                  <CardTitle>Probabilidad de helada</CardTitle>
                  <CardDescription>Para el día siguiente al de las condiciones ingresadas.</CardDescription>
                </div>
                <InfoTip>
                  Estimación del modelo: valores cercanos a 100 % indican que, en condiciones parecidas del registro histórico, la mínima horaria del
                  día siguiente suele llegar a 0 °C o menos. No es una certeza.
                </InfoTip>
              </CardHeader>
              {error && !isLoading && (
                <ErrorState
                  error={error}
                  onRetry={submitted ? () => (predict.mutate(submitted), explain.mutate(submitted)) : undefined}
                  className="mb-4"
                />
              )}
              {predict.data ? (
                <div className="flex flex-col items-center gap-4 py-2">
                  <ProbabilityGauge
                    probability={predict.data.frost_probability}
                    threshold={predict.data.threshold}
                    frostClass={predict.data.frost_class}
                    stale={isLoading || isStale}
                  />
                  {isStale && !isLoading && (
                    <p className="rounded-full bg-amber-soft px-3 py-1 text-xs text-amber-ink">
                      Resultado de valores anteriores: vuelve a calcular para actualizarlo.
                    </p>
                  )}
                  <p className="text-center text-xs text-ink-muted">
                    Modelo {predict.data.model.replace("_", " ")} v{predict.data.model_version}
                  </p>
                </div>
              ) : isLoading ? (
                <div className="flex flex-col items-center gap-3 py-10 text-sm text-ink-muted" role="status">
                  <Loader2 className="size-8 animate-spin text-sky" aria-hidden /> Consultando el modelo…
                </div>
              ) : (
                !error && (
                  <EmptyState
                    title="Completa el formulario y calcula"
                    description="El resultado aparecerá aquí con su probabilidad, su clasificación y una explicación."
                  />
                )
              )}
              <Notice tone="scope" className="mt-4">
                Simulación del modelo con valores ingresados manualmente. No es un pronóstico real ni una alerta oficial.
              </Notice>
            </Card>
          </div>
        </Reveal>
      </div>

      {explain.data && (
        <Reveal className="mt-5">
          <Card className={isStale ? "opacity-70" : undefined}>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Lightbulb className="size-5 text-sky-strong" aria-hidden /> Por qué el modelo dio este resultado
                </CardTitle>
                <CardDescription>Explicación exacta del mismo vector enviado.</CardDescription>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to="/explicabilidad">Ver en Explicabilidad</Link>
              </Button>
            </CardHeader>
            <LocalExplanation explanation={explain.data} />
          </Card>
        </Reveal>
      )}

      <ScenarioComparison seed={submitted ?? (emptyCount < 12 ? current : null)} disabled={modelUnavailable} />
    </>
  );
}
