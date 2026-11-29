import { Link } from "react-router-dom";
import { CalendarSearch, FlaskConical, Globe2, Microscope, Scale } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGlobalExplanation } from "@/hooks/use-api";
import { featureLabel } from "@/lib/features";
import { formatDate, formatNumber, formatSigned } from "@/lib/format";
import type { GlobalExplanationOut } from "@/services/api-types";
import { ContributionChart } from "./ContributionChart";
import { LocalExplanation } from "./LocalExplanation";
import { RidgeGlobalPanel, V2LocalSamplePanel } from "@/features/multimodel/V2SciencePanels";

function GlobalView({ data }: { data: GlobalExplanationOut }) {
  const maxAbs = Math.max(...data.features.map((f) => f.absolute_coefficient));
  return (
    <div className="grid gap-5 xl:grid-cols-[1.1fr_1fr] [&>*]:min-w-0">
      <Card>
        <CardHeader className="mb-2">
          <div>
            <CardTitle>Peso de cada variable en el modelo</CardTitle>
            <CardDescription>
              Coeficientes estandarizados: cuánto cambia el logit cuando la variable sube una desviación estándar del entrenamiento, con las demás
              fijas.
            </CardDescription>
          </div>
        </CardHeader>
        <ContributionChart
          ariaLabel="Coeficientes estandarizados del modelo"
          unitLabel="Coeficiente estandarizado (log-odds por 1 DE)"
          positiveLabel="si aumenta, el modelo se inclina hacia helada"
          negativeLabel="si aumenta, el modelo se aleja de helada"
          data={data.features.map((f) => ({ name: f.name, value: f.coefficient_standardized, detail: f.description }))}
        />
        <div className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
          <div className="rounded-xl bg-snow p-3">
            <p className="text-ink-muted">Intercepto (punto de partida)</p>
            <p className="mt-0.5 font-semibold tabular text-ink">{formatSigned(data.intercept_log_odds, 3)} log-odds</p>
          </div>
          <div className="rounded-xl bg-snow p-3">
            <p className="text-ink-muted">Transformación</p>
            <p className="mt-0.5 text-ink">{data.transformation}</p>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader className="mb-2">
          <div>
            <CardTitle>Importancia relativa y odds ratios</CardTitle>
            <CardDescription>Ordenadas por magnitud del coeficiente. La barra muestra la magnitud relativa al mayor coeficiente.</CardDescription>
          </div>
        </CardHeader>
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <caption className="sr-only">Coeficientes globales del modelo</caption>
            <thead className="text-xs text-ink-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 pr-3 font-medium">Variable</th>
                <th scope="col" className="py-2 pr-3 font-medium">Magnitud</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  <span className="inline-flex items-center gap-1">
                    Odds ratio
                    <InfoTip>
                      Factor por el que se multiplican las odds (probabilidad de helada ÷ probabilidad de no helada) cuando la variable sube una
                      desviación estándar. Mayor que 1: se inclina hacia helada; menor que 1: se aleja.
                    </InfoTip>
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.features.map((f) => {
                const favors = f.coefficient_standardized > 0;
                return (
                  <tr key={f.name} className="border-b border-line/60 last:border-0">
                    <th scope="row" className="py-2.5 pr-3 font-normal">
                      <p className="text-ink">{featureLabel(f.name)}</p>
                      <p className="text-xs text-ink-muted">
                        {f.description} · {f.unit}
                      </p>
                    </th>
                    <td className="w-32 py-2.5 pr-3">
                      <div className="h-2 rounded-full bg-ice" aria-hidden>
                        <div className="h-2 rounded-full bg-deep" style={{ width: `${(f.absolute_coefficient / maxAbs) * 100}%` }} />
                      </div>
                      <span className="mt-1 block text-xs tabular text-ink-soft">|β| {formatNumber(f.absolute_coefficient, 3)}</span>
                    </td>
                    <td className="py-2.5 text-right">
                      <span className="block font-semibold tabular text-ink">× {formatNumber(f.odds_ratio_per_training_sd, 3)}</span>
                      <Badge tone={favors ? "neutral" : "coral"} className="mt-1">
                        {favors ? "↑ hacia helada" : "↓ aleja de helada"}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <details className="mt-4 rounded-xl bg-snow p-3 text-xs text-ink-soft">
          <summary className="cursor-pointer font-medium text-ink">Parámetros de imputación y escalado (avanzado)</summary>
          <div className="scrollbar-thin mt-3 overflow-x-auto">
            <table className="w-full min-w-[460px] tabular">
              <thead className="text-ink-muted">
                <tr>
                  <th scope="col" className="py-1 text-left font-medium">Variable</th>
                  <th scope="col" className="py-1 text-right font-medium">Mediana (imputación)</th>
                  <th scope="col" className="py-1 text-right font-medium">Media</th>
                  <th scope="col" className="py-1 text-right font-medium">Escala (DE)</th>
                </tr>
              </thead>
              <tbody>
                {data.features.map((f) => (
                  <tr key={f.name}>
                    <th scope="row" className="py-1 text-left font-mono font-normal">{f.name}</th>
                    <td className="py-1 text-right">{formatNumber(f.imputer_median, 3)}</td>
                    <td className="py-1 text-right">{formatNumber(f.scaler_mean, 3)}</td>
                    <td className="py-1 text-right">{formatNumber(f.scaler_scale, 3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Card>

      <Card className="xl:col-span-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Scale className="size-5 text-sky-strong" aria-hidden /> Cómo leer estos valores
        </CardTitle>
        <ul className="mt-3 grid gap-3 text-sm text-ink-soft md:grid-cols-3">
          {data.limitations.map((l) => (
            <li key={l} className="rounded-2xl bg-snow p-4">
              {l}.
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-ink-muted">
          Las variables están relacionadas entre sí (por ejemplo, la mínima de hoy y el promedio de mínimas recientes); por eso un coeficiente
          aislado no indica cuánto «pesa» una condición meteorológica en la realidad.
        </p>
      </Card>
    </div>
  );
}

function LocalView() {
  const { last } = useLastExplanation();
  if (!last) {
    return (
      <EmptyState
        icon={Microscope}
        title="Aún no hay una predicción para explicar"
        description="Consulta una fecha histórica o simula condiciones en el Laboratorio. Su explicación aparecerá aquí durante esta sesión."
        action={
          <>
            <Button asChild>
              <Link to="/historica">
                <CalendarSearch aria-hidden /> Consultar una fecha
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/laboratorio">
                <FlaskConical aria-hidden /> Ir al Laboratorio
              </Link>
            </Button>
          </>
        }
        className="bg-white"
      />
    );
  }
  const e = last.explanation;
  return (
    <div className="grid gap-5 xl:grid-cols-[320px_1fr] [&>*]:min-w-0">
      <Card className="flex flex-col items-center gap-4 self-start">
        <Badge tone="outline">{last.origin === "historica" ? "Fecha histórica" : "Simulación del Laboratorio"}</Badge>
        <ProbabilityGauge probability={e.frost_probability} threshold={e.threshold} frostClass={e.frost_class} size="md" />
        {e.emission_date && (
          <dl className="w-full space-y-1 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-ink-muted">Fecha de emisión</dt>
              <dd className="text-right text-ink">{formatDate(e.emission_date, "medium")}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-muted">Fecha objetivo</dt>
              <dd className="text-right text-ink">{formatDate(e.target_date, "medium")}</dd>
            </div>
          </dl>
        )}
        <Notice tone="scope" className="w-full">
          {last.origin === "historica"
            ? "Inferencia retrospectiva sobre registros SENAMHI; no es una alerta oficial."
            : "Simulación manual: las entradas no son observaciones reales."}
        </Notice>
      </Card>
      <Card>
        <LocalExplanation explanation={e} />
      </Card>
    </div>
  );
}

export default function ExplainabilityPage() {
  const global = useGlobalExplanation();
  return (
    <>
      <PageHeader
        eyebrow="Explicabilidad (XAI)"
        title="Qué factores influyen en el modelo"
        description="La regresión logística y Ridge se descomponen en aportes individuales. Los pesos describen cálculos predictivos, no relaciones de causa y efecto en la atmósfera."
      />
      <Reveal>
        <Tabs defaultValue="global">
          <TabsList aria-label="Tipo de explicación">
            <TabsTrigger value="global">
              <Globe2 aria-hidden /> Visión global
            </TabsTrigger>
            <TabsTrigger value="local">
              <Microscope aria-hidden /> Una predicción concreta
            </TabsTrigger>
          </TabsList>
          <TabsContent value="global">
            {global.isPending && <LoadingState variant="chart" className="card-surface p-6" label="Cargando coeficientes del modelo" />}
            {global.isError && <ErrorState error={global.error} onRetry={() => void global.refetch()} />}
            {global.data && <GlobalView data={global.data} />}
          </TabsContent>
          <TabsContent value="local">
            <LocalView />
          </TabsContent>
        </Tabs>
      </Reveal>
      <RidgeGlobalPanel />
      <V2LocalSamplePanel />
    </>
  );
}
