import { ArrowDownRight, ArrowUpRight, Calculator, PencilLine, TableProperties } from "lucide-react";
import { InfoTip } from "@/components/common/InfoTip";
import { Notice } from "@/components/common/Notice";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { featureLabel, featureUnit } from "@/lib/features";
import { formatNumber, formatProbability, formatSigned } from "@/lib/format";
import type { ExplanationOut } from "@/services/api-types";
import { ContributionChart, FAVOR_COLOR, OPPOSE_COLOR } from "./ContributionChart";

function SignalList({ title, names, explanation, tone }: { title: string; names: string[]; explanation: ExplanationOut; tone: "favor" | "oppose" }) {
  const Icon = tone === "favor" ? ArrowUpRight : ArrowDownRight;
  const color = tone === "favor" ? FAVOR_COLOR : OPPOSE_COLOR;
  return (
    <div className="rounded-2xl border border-line bg-snow p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-ink">
        <span className="grid size-7 place-items-center rounded-lg text-white" style={{ background: color }}>
          <Icon className="size-4" aria-hidden />
        </span>
        {title}
      </p>
      {names.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">Ninguna señal en esta dirección.</p>
      ) : (
        <ol className="mt-3 space-y-2">
          {names.map((name, i) => {
            const row = explanation.features.find((f) => f.name === name);
            return (
              <li key={name} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-ink">
                  <span className="mr-1.5 text-ink-muted tabular">{i + 1}.</span>
                  {featureLabel(name)}
                </span>
                {row && <span className="shrink-0 tabular text-xs text-ink-soft">{formatSigned(row.contribution_log_odds, 2)}</span>}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

/** Explicación local exacta del modelo para un vector (manual o histórico). */
export function LocalExplanation({ explanation }: { explanation: ExplanationOut }) {
  const sum = explanation.features.reduce((acc, f) => acc + f.contribution_log_odds, 0);
  const imputed = explanation.features.filter((f) => f.imputed);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <SignalList title="Señales que favorecen la helada" names={explanation.top_favoring} explanation={explanation} tone="favor" />
        <SignalList title="Señales que la desfavorecen" names={explanation.top_opposing} explanation={explanation} tone="oppose" />
      </div>

      {imputed.length > 0 && (
        <Notice tone="caution" title={`${imputed.length === 1 ? "Un dato no estaba disponible" : `${imputed.length} datos no estaban disponibles`}`}>
          El modelo completó {imputed.length === 1 ? "este dato" : "estos datos"} con un valor de referencia (la mediana del entrenamiento):{" "}
          {imputed.map((f, i) => (
            <span key={f.name}>
              {i > 0 && "; "}
              <strong className="font-medium text-ink">{featureLabel(f.name)}</strong> = {formatNumber(f.used_value, 2)} {featureUnit(f.name)}
            </span>
          ))}
          .
        </Notice>
      )}

      <div>
        <div className="mb-2 flex items-center gap-1.5">
          <h3 className="text-base font-semibold">Qué factores influyeron en el resultado</h3>
          <InfoTip>
            Cada barra es el aporte de una variable al logit (log-odds) del modelo. No equivale a grados ni a puntos porcentuales de probabilidad, y
            describe al modelo, no una relación causa-efecto.
          </InfoTip>
        </div>
        <ContributionChart
          ariaLabel="Aporte de cada variable al logit del modelo"
          data={explanation.features.map((f) => ({
            name: f.name,
            value: f.contribution_log_odds,
            detail: `Valor usado: ${formatNumber(f.used_value, 2)} ${featureUnit(f.name)}${f.imputed ? " (completado)" : ""}`,
          }))}
        />
      </div>

      <Accordion type="multiple" className="rounded-2xl border border-line bg-white px-4">
        <AccordionItem value="logit">
          <AccordionTrigger>
            <span className="flex items-center gap-2 text-sm">
              <Calculator className="size-4 text-sky-strong" aria-hidden /> Cómo se reconstruye la probabilidad
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <p>
              El modelo suma un valor de partida (intercepto) y los 12 aportes. El total (logit) se convierte en probabilidad con la función
              sigmoide. La API comprueba que esta reconstrucción coincide con el pipeline.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-xs text-ink sm:text-sm">
              <span className="rounded-lg bg-ice px-2.5 py-1.5">intercepto {formatSigned(explanation.intercept_log_odds, 3)}</span>
              <span aria-hidden>+</span>
              <span className="rounded-lg bg-ice px-2.5 py-1.5">Σ aportes {formatSigned(sum, 3)}</span>
              <span aria-hidden>=</span>
              <span className="rounded-lg bg-deep px-2.5 py-1.5 text-white">logit {formatSigned(explanation.total_log_odds, 3)}</span>
              <span aria-hidden>→</span>
              <span className="rounded-lg bg-frost px-2.5 py-1.5">sigmoide = {formatProbability(explanation.reconstructed_probability, 2)}</span>
            </div>
            <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-3">
              <div className="rounded-xl bg-snow p-3">
                <dt className="text-ink-muted">Probabilidad reconstruida</dt>
                <dd className="mt-0.5 font-semibold tabular text-ink">{formatNumber(explanation.reconstructed_probability, 6)}</dd>
              </div>
              <div className="rounded-xl bg-snow p-3">
                <dt className="text-ink-muted">Probabilidad del pipeline</dt>
                <dd className="mt-0.5 font-semibold tabular text-ink">{formatNumber(explanation.pipeline_probability, 6)}</dd>
              </div>
              <div className="rounded-xl bg-snow p-3">
                <dt className="text-ink-muted">Diferencia numérica</dt>
                <dd className="mt-0.5 font-semibold tabular text-ink">{explanation.numerical_difference.toExponential(2)}</dd>
              </div>
            </dl>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="table">
          <AccordionTrigger>
            <span className="flex items-center gap-2 text-sm">
              <TableProperties className="size-4 text-sky-strong" aria-hidden /> Detalle técnico de las 12 variables
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <div className="scrollbar-thin overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <caption className="sr-only">Contribuciones locales por variable</caption>
                <thead className="text-ink-muted">
                  <tr className="border-b border-line">
                    <th scope="col" className="py-2 pr-3 font-medium">Variable</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">Ingresado</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">Usado</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">Estandarizado (z)</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">Coeficiente</th>
                    <th scope="col" className="py-2 text-right font-medium">Aporte (log-odds)</th>
                  </tr>
                </thead>
                <tbody className="tabular text-ink">
                  {explanation.features.map((f) => (
                    <tr key={f.name} className="border-b border-line/60 last:border-0">
                      <th scope="row" className="py-2 pr-3 font-normal">
                        {featureLabel(f.name)}
                        <span className="ml-1 font-mono text-[10px] text-ink-muted">{f.name}</span>
                      </th>
                      <td className="py-2 pr-3 text-right">{f.input_value === null ? <span className="text-amber-ink">Dato no disponible</span> : formatNumber(f.input_value, 2)}</td>
                      <td className="py-2 pr-3 text-right">
                        {formatNumber(f.used_value, 2)} {featureUnit(f.name)}
                        {f.imputed && <PencilLine className="ml-1 inline size-3 text-amber-ink" aria-label="completado" />}
                      </td>
                      <td className="py-2 pr-3 text-right">{formatSigned(f.transformed_value, 3)}</td>
                      <td className="py-2 pr-3 text-right">{formatSigned(f.coefficient, 3)}</td>
                      <td className="py-2 text-right font-semibold">{formatSigned(f.contribution_log_odds, 3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <Notice tone="scope" title="Resumen técnico de la API">{explanation.interpretation}</Notice>
    </div>
  );
}
