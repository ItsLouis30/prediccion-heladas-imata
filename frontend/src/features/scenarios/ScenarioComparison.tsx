import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, ArrowRightLeft, Copy, GitCompareArrows, Import, Loader2, Snowflake, Sun, TriangleAlert } from "lucide-react";
import { motion } from "motion/react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Notice } from "@/components/common/Notice";
import { Reveal } from "@/components/common/Reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useExplainScenarios } from "@/hooks/use-api";
import { emptyFeatureValues, featureFormSchema, fromFeaturesIn, serverFieldErrors, toFeaturesIn, type FeatureFormValues } from "@/lib/feature-schema";
import { featureLabel } from "@/lib/features";
import { formatProbability, formatSigned } from "@/lib/format";
import { cn } from "@/lib/utils";
import { isApiError } from "@/services/api-client";
import type { ExplanationOut, FeatureName, FeaturesIn, ScenarioOut } from "@/services/api-types";
import { ContributionChart } from "@/features/explainability/ContributionChart";
import { FeatureFields } from "@/features/prediction/FeatureFields";

function ScenarioCard({ label, explanation, accent }: { label: string; explanation: ExplanationOut; accent: "a" | "b" }) {
  const isFrost = explanation.frost_class === 1;
  return (
    <div className={cn("flex-1 rounded-2xl border p-4", accent === "a" ? "border-line bg-snow" : "border-frost bg-ice/60")}>
      <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{label}</p>
      <p className="mt-1 font-display text-4xl font-semibold tabular text-ink">{formatProbability(explanation.frost_probability)}</p>
      <p className="mt-1 text-xs text-ink-muted">probabilidad de helada</p>
      <Badge tone={isFrost ? "frost" : "amber"} className="mt-3">
        {isFrost ? <Snowflake aria-hidden /> : <Sun aria-hidden />}
        {isFrost ? "Helada" : "Sin helada"}
      </Badge>
    </div>
  );
}

function ScenarioResult({ result }: { result: ScenarioOut }) {
  const delta = result.probability_difference_percentage_points; // ya en puntos porcentuales
  const changes = (Object.entries(result.contribution_changes_log_odds) as Array<[FeatureName, number]>).filter(([, v]) => Math.abs(v) > 1e-9);
  return (
    <div className="space-y-5">
      <div className="flex flex-col items-stretch gap-3 md:flex-row md:items-center">
        <ScenarioCard label="Escenario A · original" explanation={result.original} accent="a" />
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="flex flex-col items-center justify-center gap-1 px-2 text-center"
        >
          <ArrowRight className="hidden size-5 text-ink-muted md:block" aria-hidden />
          <p className="font-display text-2xl font-semibold tabular text-ink">{formatSigned(delta, 1)} pp</p>
          <p className="max-w-36 text-xs text-ink-muted">diferencia de probabilidad (B − A)</p>
          {result.class_changed ? (
            <Badge tone="amber" className="mt-1">
              <ArrowRightLeft aria-hidden /> Cambió la clasificación
            </Badge>
          ) : (
            <Badge tone="outline" className="mt-1">
              Misma clasificación
            </Badge>
          )}
        </motion.div>
        <ScenarioCard label="Escenario B · modificado" explanation={result.modified} accent="b" />
      </div>

      {changes.length === 0 ? (
        <Notice>Los dos escenarios son idénticos para el modelo: ningún aporte cambió y la diferencia es 0 pp.</Notice>
      ) : (
        <div>
          <h3 className="mb-1 text-base font-semibold">Aportes que cambiaron</h3>
          <p className="mb-3 text-sm text-ink-muted">
            Cambio en el aporte de cada variable al logit al pasar de A a B ({changes.length} de 12). Unidades: log-odds.
          </p>
          <ContributionChart
            ariaLabel="Cambio en los aportes al logit entre escenario A y B"
            unitLabel="Cambio del aporte (log-odds, B − A)"
            positiveLabel="en B empuja más hacia helada"
            negativeLabel="en B empuja menos hacia helada"
            data={changes.map(([name, value]) => ({ name, value }))}
          />
          <ul className="sr-only">
            {changes.map(([name, value]) => (
              <li key={name}>
                {featureLabel(name)}: {formatSigned(value, 3)} log-odds
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.warnings.length > 0 && (
        <div className="rounded-2xl border border-amber/40 bg-amber-soft/60 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <TriangleAlert className="size-4 text-amber-ink" aria-hidden /> Advertencias de coherencia
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft">
            {result.warnings.map((w) => (
              <li key={w}>{w}.</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Comparador A/B dentro del Laboratorio (`POST /explain/scenarios`). */
export function ScenarioComparison({ seed, disabled = false }: { seed: FeaturesIn | null; disabled?: boolean }) {
  const scenarios = useExplainScenarios();
  const [tab, setTab] = useState<"a" | "b">("a");
  const formA = useForm<FeatureFormValues>({ resolver: zodResolver(featureFormSchema), defaultValues: emptyFeatureValues(), mode: "onBlur" });
  const formB = useForm<FeatureFormValues>({ resolver: zodResolver(featureFormSchema), defaultValues: emptyFeatureValues(), mode: "onBlur" });

  const error = scenarios.error;
  const issues = isApiError(error) && error.kind === "validation" ? error.issues : [];

  const importSeed = () => {
    if (!seed) return;
    formA.reset(fromFeaturesIn(seed));
    formB.reset(fromFeaturesIn(seed));
    scenarios.reset();
  };

  const copyAtoB = () => {
    formB.reset(formA.getValues());
  };

  const compare = async () => {
    const [okA, okB] = await Promise.all([formA.trigger(), formB.trigger()]);
    if (!okA) return setTab("a");
    if (!okB) return setTab("b");
    scenarios.mutate({ original: toFeaturesIn(formA.getValues()), modified: toFeaturesIn(formB.getValues()) });
  };

  const fields = (which: "a" | "b") => {
    const f = which === "a" ? formA : formB;
    return (
      <FeatureFields
        compact
        register={f.register}
        setValue={f.setValue}
        errors={f.formState.errors}
        serverErrors={serverFieldErrors(issues, which === "a" ? "original" : "modified")}
        disabled={scenarios.isPending}
      />
    );
  };

  return (
    <Reveal className="mt-5">
      <Card id="comparar">
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <GitCompareArrows className="size-5 text-sky-strong" aria-hidden /> Comparar dos escenarios
            </CardTitle>
            <CardDescription>
              Cambia uno o varios valores y observa cómo se mueve la probabilidad. Útil para preguntas del tipo «¿y si la humedad hubiera sido
              mayor?».
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="soft" onClick={importSeed} disabled={!seed}>
              <Import aria-hidden /> Usar valores del formulario
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={copyAtoB}>
              <Copy aria-hidden /> Copiar A en B
            </Button>
          </div>
        </CardHeader>

        {/* Móvil y tablet: un escenario visible a la vez; escritorio: ambos lado a lado. */}
        <Tabs value={tab} onValueChange={(v) => setTab(v as "a" | "b")} className="mb-4 lg:hidden">
          <TabsList aria-label="Escenario a editar">
            <TabsTrigger value="a">Escenario A</TabsTrigger>
            <TabsTrigger value="b">Escenario B</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="grid gap-5 lg:grid-cols-2">
          <section aria-label="Escenario A, original" className={cn(tab !== "a" && "hidden lg:block")}>
            <p className="mb-3 font-display text-sm font-semibold text-ink">Escenario A · original</p>
            {fields("a")}
          </section>
          <section aria-label="Escenario B, modificado" className={cn(tab !== "b" && "hidden lg:block")}>
            <p className="mb-3 font-display text-sm font-semibold text-ink">Escenario B · modificado</p>
            {fields("b")}
          </section>
        </div>

        <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-xs text-ink-muted">
            Comparación descriptiva del modelo: modificar una entrada no demuestra que esa condición cause la helada.
          </p>
          <Button type="button" size="lg" onClick={() => void compare()} disabled={scenarios.isPending || disabled}>
            {scenarios.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <GitCompareArrows aria-hidden />}
            {scenarios.isPending ? "Comparando…" : "Comparar escenarios"}
          </Button>
        </div>

        <div className="mt-5" aria-live="polite">
          {error && <ErrorState error={error} onRetry={() => void compare()} />}
          {scenarios.data && <ScenarioResult result={scenarios.data} />}
          {!scenarios.data && !error && !scenarios.isPending && (
            <EmptyState
              icon={GitCompareArrows}
              title="Prepara dos escenarios"
              description="Importa los valores del formulario principal, modifica el escenario B y pulsa «Comparar escenarios»."
            />
          )}
        </div>
      </Card>
    </Reveal>
  );
}
