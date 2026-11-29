import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Award, FileText, FlaskRound, GitBranch, Lock, Target } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { InfoTip } from "@/components/common/InfoTip";
import { LoadingState } from "@/components/common/LoadingState";
import { Notice } from "@/components/common/Notice";
import { PageHeader } from "@/components/common/PageHeader";
import { Reveal } from "@/components/common/Reveal";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useComparison, useMetrics } from "@/hooks/use-api";
import { TEST_COMPOSITION, TEST_SECONDARY, TUNING_EXPERIMENT, VALIDATION_FOLDS, VALIDATION_MEANS, VALIDATION_SOURCE } from "@/lib/documented";
import { MODEL_DESCRIPTIONS, MODEL_KIND, modelName } from "@/lib/features";
import { formatDate, formatInteger, formatNumber, formatSigned } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MetricRowOut } from "@/services/api-types";
import { ClassificationSupplementPanel, RidgeEvaluationPanel } from "@/features/multimodel/V2SciencePanels";

const HIGHLIGHT = "#1E4E8C";
const MUTED = "#B9DFFF";

const METRIC_INFO: Record<string, { label: string; help: string; better: "higher" | "lower" }> = {
  balanced_accuracy: {
    label: "Balanced accuracy",
    help: "Promedio entre el acierto en días con helada y en días sin helada. No se deja engañar cuando una clase es mucho más frecuente. Métrica principal del proyecto.",
    better: "higher",
  },
  brier: {
    label: "Brier score",
    help: "Error cuadrático medio de las probabilidades (0 = perfecto). Mide si las probabilidades son confiables, no solo la clase.",
    better: "lower",
  },
  recall_helada: { label: "Recall de helada", help: "De los días que sí tuvieron helada, qué fracción detectó el modelo.", better: "higher" },
  especificidad_no_helada: { label: "Especificidad", help: "De los días sin helada, qué fracción reconoció correctamente el modelo.", better: "higher" },
  f1_helada: { label: "F1 helada", help: "Equilibrio entre precisión y recall para la clase helada.", better: "higher" },
  f1_no_helada: { label: "F1 no helada", help: "Equilibrio entre precisión y recall para la clase sin helada.", better: "higher" },
};

function MetricTile({ metric, value, reference, referenceLabel }: { metric: keyof typeof METRIC_INFO; value: number; reference?: number; referenceLabel?: string }) {
  const info = METRIC_INFO[metric];
  const diff = reference !== undefined ? value - reference : null;
  const improved = diff !== null && (info.better === "higher" ? diff > 0 : diff < 0);
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-1 text-xs text-ink-muted">
        {info.label}
        <InfoTip>{info.help}</InfoTip>
      </div>
      <p className="mt-1 font-display text-3xl font-semibold tabular text-ink">{formatNumber(value, 3)}</p>
      {diff !== null && referenceLabel && (
        <p className={cn("mt-1 text-xs", improved ? "text-green-ink" : "text-coral-ink")}>
          {formatSigned(diff, 3)} vs. {referenceLabel} {improved ? "(mejor)" : "(peor)"}
        </p>
      )}
      <p className="mt-0.5 text-[11px] text-ink-muted">{info.better === "higher" ? "Mayor es mejor" : "Menor es mejor"}</p>
    </div>
  );
}

function ConfusionMatrix({ row, highlight = false }: { row: MetricRowOut; highlight?: boolean }) {
  const cells = [
    { label: "Sin helada bien reconocidos", short: "VN", value: row.tn, ok: true },
    { label: "Falsas alarmas", short: "FP", value: row.fp, ok: false },
    { label: "Heladas no detectadas", short: "FN", value: row.fn, ok: false },
    { label: "Heladas detectadas", short: "VP", value: row.tp, ok: true },
  ];
  const max = Math.max(row.tn, row.fp, row.fn, row.tp);
  return (
    <figure className={cn("rounded-2xl border p-4", highlight ? "border-sky bg-ice/50" : "border-line bg-white")}>
      <figcaption className="mb-3 flex items-center justify-between gap-2">
        <span className="font-display text-sm font-semibold text-ink">{modelName(row.modelo)}</span>
        <Badge tone={MODEL_KIND[row.modelo] === "baseline" ? "outline" : "neutral"}>{MODEL_KIND[row.modelo] === "baseline" ? "Referencia" : "Modelo"}</Badge>
      </figcaption>
      <div className="grid grid-cols-[auto_1fr_1fr] gap-1.5 text-center text-xs">
        <span />
        <span className="pb-1 text-ink-muted">Predijo sin helada</span>
        <span className="pb-1 text-ink-muted">Predijo helada</span>
        {[0, 1].map((r) => (
          <div key={r} className="contents">
            <span className="flex items-center pr-1 text-left text-ink-muted [writing-mode:horizontal-tb]">{r === 0 ? "Real: sin helada" : "Real: helada"}</span>
            {cells.slice(r * 2, r * 2 + 2).map((c) => (
              <div
                key={c.short}
                className={cn("rounded-xl px-2 py-3", c.ok ? "text-white" : "border text-ink")}
                style={
                  c.ok
                    ? { background: `rgb(30 78 140 / ${0.72 + 0.28 * (c.value / max)})` }
                    : { background: `rgb(232 93 117 / ${0.08 + 0.3 * (c.value / max)})`, borderColor: "rgb(232 93 117 / 0.35)" }
                }
                title={c.label}
              >
                <span className="block font-display text-xl font-semibold tabular">{formatInteger(c.value)}</span>
                <span className={cn("block text-[10px]", c.ok ? "text-white/85" : "text-ink-soft")}>
                  {c.short} · {c.label}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </figure>
  );
}

function BarTip({ active, payload, metric }: { active?: boolean; payload?: Array<{ payload: { modelo: string; value: number } }>; metric: string }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-ink">{modelName(d.modelo)}</p>
      <p className="tabular text-ink-soft">
        {metric}: {formatNumber(d.value, 4)}
      </p>
      <p className="mt-0.5 max-w-56 text-ink-muted">{MODEL_DESCRIPTIONS[d.modelo]}</p>
    </div>
  );
}

function MetricBars({ rows, metric, highlight }: { rows: MetricRowOut[]; metric: "balanced_accuracy" | "brier"; highlight: string }) {
  const info = METRIC_INFO[metric];
  const data = rows
    .map((r) => ({ modelo: r.modelo, name: modelName(r.modelo), value: r[metric] }))
    .sort((a, b) => (info.better === "higher" ? b.value - a.value : a.value - b.value));
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 48, bottom: 8, left: 4 }} barCategoryGap={8}>
          <CartesianGrid horizontal={false} stroke="#E6EEF7" />
          <XAxis
            type="number"
            domain={[0, metric === "brier" ? 0.25 : 1]}
            ticks={metric === "brier" ? [0, 0.05, 0.1, 0.15, 0.2, 0.25] : [0, 0.25, 0.5, 0.75, 1]}
            tickLine={false} axisLine={false} tickFormatter={(v: number) => formatNumber(v, 2)} />
          <YAxis type="category" dataKey="name" width={150} tickLine={false} axisLine={false} interval={0} />
          <Tooltip cursor={{ fill: "#EAF4FF", opacity: 0.6 }} content={<BarTip metric={info.label} />} />
          <Bar dataKey="value" radius={4} maxBarSize={22} animationDuration={700}>
            {data.map((d) => (
              <Cell key={d.modelo} fill={d.modelo === highlight ? HIGHLIGHT : MUTED} />
            ))}
            <LabelList dataKey="value" position="right" formatter={(v: unknown) => formatNumber(Number(v), 3)} fill="#4A5F7D" fontSize={11} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function TestFinal() {
  const metrics = useMetrics();
  const comparison = useComparison();
  if (metrics.isPending) return <LoadingState rows={6} className="card-surface p-6" label="Cargando métricas del test final" />;
  if (metrics.isError) return <ErrorState error={metrics.error} title="No se pudieron cargar las métricas guardadas" onRetry={() => void metrics.refetch()} />;
  const data = metrics.data;
  const selected = comparison.data?.selected_model ?? data.selected_before_test;
  const main = data.results.find((r) => r.modelo === selected);
  const persistence = data.results.find((r) => r.modelo === "persistencia");
  const climatology = data.results.find((r) => r.modelo === "climatologia_mensual");
  const ordered = [...data.results].sort((a, b) => (a.modelo === selected ? -1 : b.modelo === selected ? 1 : b.balanced_accuracy - a.balanced_accuracy));

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Lock className="size-4 text-sky-strong" aria-hidden /> Test final histórico, evaluado una sola vez
            </p>
            <p className="mt-1 max-w-2xl text-sm text-ink-soft">
              Entrenamiento con fechas {formatDate(data.train_period[0], "medium")} – {formatDate(data.train_period[1], "medium")}. Evaluación sobre
              fechas objetivo {formatDate(data.test_target_period[0], "medium")} – {formatDate(data.test_target_period[1], "medium")}, que el modelo
              nunca vio. Modelo elegido antes de abrir el test: <strong className="text-ink">{modelName(data.selected_before_test)}</strong>.
            </p>
            {comparison.data && <p className="mt-1 text-xs text-ink-muted">Regla de selección: {comparison.data.selection_rule}.</p>}
          </div>
          {main && (
            <dl className="grid shrink-0 grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-snow px-4 py-3">
                <dt className="text-[11px] text-ink-muted">Pares evaluados</dt>
                <dd className="font-display text-xl font-semibold tabular">{formatInteger(main.n_test)}</dd>
              </div>
              <div className="rounded-2xl bg-ice px-4 py-3">
                <dt className="text-[11px] text-ink-muted">Con helada</dt>
                <dd className="font-display text-xl font-semibold tabular">{formatInteger(main.positivos_test)}</dd>
              </div>
              <div className="rounded-2xl bg-snow px-4 py-3">
                <dt className="text-[11px] text-ink-muted">Sin helada</dt>
                <dd className="font-display text-xl font-semibold tabular">{formatInteger(main.negativos_test)}</dd>
              </div>
            </dl>
          )}
        </div>
      </Card>

      {main && (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-3 2xl:grid-cols-6">
          <MetricTile metric="balanced_accuracy" value={main.balanced_accuracy} reference={persistence?.balanced_accuracy} referenceLabel="persistencia" />
          <MetricTile metric="brier" value={main.brier} reference={climatology?.brier} referenceLabel="climatología" />
          <MetricTile metric="recall_helada" value={main.recall_helada} reference={persistence?.recall_helada} referenceLabel="persistencia" />
          <MetricTile metric="especificidad_no_helada" value={main.especificidad_no_helada} reference={persistence?.especificidad_no_helada} referenceLabel="persistencia" />
          <MetricTile metric="f1_helada" value={main.f1_helada} />
          <MetricTile metric="f1_no_helada" value={main.f1_no_helada} />
        </div>
      )}

      {main && (
        <Notice>
          Fortaleza principal: reconoció {main.tn} de {main.negativos_test} días sin helada (persistencia: {persistence?.tn ?? "—"}), y obtuvo el Brier más bajo de
          todos los métodos. Errores visibles: {main.fn} heladas no detectadas y {main.fp} falsas alarmas. La balanced accuracy describe el conjunto de prueba, no
          la certeza de una predicción individual.
        </Notice>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader className="mb-2">
            <div>
              <CardTitle>Balanced accuracy por método</CardTitle>
              <CardDescription>Modelos frente a referencias simples. Mayor es mejor.</CardDescription>
            </div>
          </CardHeader>
          <MetricBars rows={data.results} metric="balanced_accuracy" highlight={selected} />
        </Card>
        <Card>
          <CardHeader className="mb-2">
            <div>
              <CardTitle>Brier score por método</CardTitle>
              <CardDescription>Calidad de las probabilidades. Menor es mejor.</CardDescription>
            </div>
          </CardHeader>
          <MetricBars rows={data.results} metric="brier" highlight={selected} />
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Matrices de confusión</CardTitle>
            <CardDescription>Aciertos (azul) y errores (coral) de cada método sobre los mismos {main?.n_test ?? ""} pares.</CardDescription>
          </div>
        </CardHeader>
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {ordered.map((r) => (
            <ConfusionMatrix key={r.modelo} row={r} highlight={r.modelo === selected} />
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Tabla completa</CardTitle>
            <CardDescription>Valores exactos servidos por la API (`/model/metrics`).</CardDescription>
          </div>
        </CardHeader>
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <caption className="sr-only">Métricas del test final por método</caption>
            <thead className="text-xs text-ink-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 pr-3 font-medium">Método</th>
                <th scope="col" className="py-2 pr-3 font-medium">VN / FP / FN / VP</th>
                {Object.entries(METRIC_INFO).map(([k, v]) => (
                  <th key={k} scope="col" className="py-2 pr-3 text-right font-medium">
                    {v.label} {v.better === "lower" ? "↓" : "↑"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular">
              {ordered.map((r) => (
                <tr key={r.modelo} className={cn("border-b border-line/60 last:border-0", r.modelo === selected && "bg-ice/60 font-semibold")}>
                  <th scope="row" className="py-2.5 pr-3 font-[inherit] text-ink">
                    {modelName(r.modelo)}
                    {MODEL_KIND[r.modelo] === "baseline" && <span className="ml-1 text-xs font-normal text-ink-muted">(referencia)</span>}
                  </th>
                  <td className="py-2.5 pr-3 text-ink-soft">
                    {r.tn} / {r.fp} / {r.fn} / {r.tp}
                  </td>
                  {(Object.keys(METRIC_INFO) as Array<keyof MetricRowOut>).map((k) => (
                    <td key={k} className="py-2.5 pr-3 text-right text-ink">
                      {formatNumber(r[k] as number, 3)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardTitle className="text-base">Análisis secundarios documentados</CardTitle>
        <CardDescription>
          Fuente: <code>{TEST_COMPOSITION.source.file}</code>. Descriptivos; no cambiaron el modelo.
        </CardDescription>
        <ul className="mt-4 grid gap-3 md:grid-cols-3">
          {TEST_SECONDARY.map((s) => (
            <li key={s.title} className="rounded-2xl bg-snow p-4 text-sm">
              <p className="font-semibold text-ink">{s.title}</p>
              <p className="mt-1 text-ink-soft">{s.text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-ink-muted">
          Se excluyeron {TEST_COMPOSITION.excluded} de {TEST_COMPOSITION.candidates} fechas objetivo por cobertura horaria insuficiente. La proporción de
          heladas en el test (69,7 %) fue menor que en entrenamiento ({TEST_COMPOSITION.trainPrevalence}).
        </p>
      </Card>
    </div>
  );
}

const FOLD_SERIES = [
  { modelo: "logistica", color: "#2F7FC4" },
  { modelo: "persistencia", color: "#E85D75" },
];

function Validation() {
  const years = [2019, 2020, 2021, 2022];
  const data = years.map((fold) => {
    const row: Record<string, number> = { fold };
    for (const r of VALIDATION_FOLDS.filter((x) => x.fold === fold)) row[r.modelo] = r.balanced_accuracy;
    row.n_train = VALIDATION_FOLDS.find((x) => x.fold === fold)?.n_train ?? 0;
    row.n_valid = VALIDATION_FOLDS.find((x) => x.fold === fold)?.n_valid ?? 0;
    return row;
  });
  const means = Object.entries(VALIDATION_MEANS).sort((a, b) => b[1].balanced_accuracy - a[1].balanced_accuracy);
  return (
    <div className="space-y-5">
      <Notice title="Etapa de desarrollo (antes del test)">
        Cuatro validaciones cronológicas con entrenamiento creciente: cada año 2019–2022 se evaluó entrenando solo con años anteriores. Aquí se eligió la
        regresión logística. Fuente documental: <code>{VALIDATION_SOURCE.file}</code>.
      </Notice>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader className="mb-2">
            <div>
              <CardTitle>Balanced accuracy por año de validación</CardTitle>
              <CardDescription>Regresión logística frente a persistencia. La logística superó a persistencia en los cuatro años.</CardDescription>
            </div>
          </CardHeader>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 10, right: 16, bottom: 0, left: -8 }}>
                <CartesianGrid vertical={false} stroke="#E6EEF7" />
                <XAxis dataKey="fold" tickLine={false} axisLine={false} />
                <YAxis domain={[0.7, 0.9]} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatNumber(v, 2)} width={48} />
                <Tooltip
                  formatter={(v: unknown, name: unknown) => [formatNumber(Number(v), 3), modelName(String(name))]}
                  labelFormatter={(l: unknown) => `Validación ${String(l)}`}
                  contentStyle={{ borderRadius: 12, borderColor: "#DDE8F4", fontSize: 12 }}
                />
                <Legend formatter={(v: string) => <span className="text-xs text-ink-soft">{modelName(v)}</span>} />
                {FOLD_SERIES.map((s) => (
                  <Line key={s.modelo} dataKey={s.modelo} stroke={s.color} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: "#fff" }} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="scrollbar-thin mt-3 overflow-x-auto">
            <table className="w-full min-w-[420px] text-xs tabular">
              <caption className="sr-only">Tamaños de cada validación</caption>
              <thead className="text-ink-muted">
                <tr>
                  <th scope="col" className="py-1 text-left font-medium">Año validado</th>
                  <th scope="col" className="py-1 text-right font-medium">Pares de entrenamiento</th>
                  <th scope="col" className="py-1 text-right font-medium">Pares de validación</th>
                  <th scope="col" className="py-1 text-right font-medium">BA logística</th>
                  <th scope="col" className="py-1 text-right font-medium">BA persistencia</th>
                </tr>
              </thead>
              <tbody>
                {data.map((d) => (
                  <tr key={d.fold} className="border-t border-line/60">
                    <th scope="row" className="py-1.5 text-left font-normal">{d.fold}</th>
                    <td className="py-1.5 text-right">{formatInteger(d.n_train)}</td>
                    <td className="py-1.5 text-right">{formatInteger(d.n_valid)}</td>
                    <td className="py-1.5 text-right">{formatNumber(d.logistica, 3)}</td>
                    <td className="py-1.5 text-right">{formatNumber(d.persistencia, 3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card>
          <CardTitle className="text-base">Promedio de los cuatro años</CardTitle>
          <CardDescription>Media no ponderada por método.</CardDescription>
          <table className="mt-4 w-full text-sm tabular">
            <thead className="text-xs text-ink-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 text-left font-medium">Método</th>
                <th scope="col" className="py-2 text-right font-medium">BA ↑</th>
                <th scope="col" className="py-2 text-right font-medium">Brier ↓</th>
              </tr>
            </thead>
            <tbody>
              {means.map(([m, v]) => (
                <tr key={m} className={cn("border-b border-line/60 last:border-0", m === "logistica" && "bg-ice/60 font-semibold")}>
                  <th scope="row" className="py-2 text-left font-[inherit]">{modelName(m)}</th>
                  <td className="py-2 text-right">{formatNumber(v.balanced_accuracy, 3)}</td>
                  <td className="py-2 text-right">{formatNumber(v.brier, 3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}

function Tuning() {
  return (
    <div className="space-y-5">
      <Notice title="Experimento posterior, separado del test">
        Se realizó después de congelar la evaluación oficial, usando solo datos anteriores a 2023. Sus cifras son de validación y no reemplazan los
        resultados del test. Fuente: <code>{TUNING_EXPERIMENT.source.file}</code>.
      </Notice>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <p className="text-xs text-ink-muted">Configuraciones comparadas</p>
          <p className="mt-1 font-display text-4xl font-semibold tabular">{TUNING_EXPERIMENT.configurations}</p>
          <p className="mt-2 text-sm text-ink-soft">Regresión logística con distintos valores de regularización (C), penalización L1/L2 y peso de clases.</p>
        </Card>
        <Card>
          <p className="text-xs text-ink-muted">Balanced accuracy media (validación anidada)</p>
          <div className="mt-2 flex items-end gap-6">
            <div>
              <p className="font-display text-2xl font-semibold tabular">{formatNumber(TUNING_EXPERIMENT.originalMeanBA, 6)}</p>
              <p className="text-xs text-ink-muted">Procedimiento original</p>
            </div>
            <div>
              <p className="font-display text-2xl font-semibold tabular">{formatNumber(TUNING_EXPERIMENT.tunedMeanBA, 6)}</p>
              <p className="text-xs text-ink-muted">Con optimización</p>
            </div>
          </div>
          <p className="mt-3 text-sm text-ink-soft">
            Diferencia: <strong className="text-ink">+{formatNumber(TUNING_EXPERIMENT.delta, 6)}</strong>, frente al mínimo de {formatNumber(TUNING_EXPERIMENT.materialThreshold, 2)}{" "}
            exigido.
          </p>
        </Card>
        <Card className="bg-ice/50">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Award className="size-4 text-sky-strong" aria-hidden /> Dictamen
          </p>
          <p className="mt-2 text-sm text-ink-soft">{TUNING_EXPERIMENT.verdict}</p>
          <p className="mt-2 text-xs text-ink-muted">Que un ajuste más complejo no mejore materialmente indica que el modelo oficial ya era una opción razonable.</p>
        </Card>
      </div>
    </div>
  );
}

export default function EvaluationPage() {
  const [tab, setTab] = useState("test");
  return (
    <>
      <PageHeader
        eyebrow="Evaluación científica"
        title="¿Qué tan bien funcionó el modelo?"
        description="La logística cuenta con validación y test final independiente. Ridge experimental cuenta con validación cronológica pretest. Sus métricas miden objetivos distintos."
      />
      <Reveal>
        <div className="mb-5 grid gap-3 md:grid-cols-3">
          {[
            { id: "validacion", icon: GitBranch, title: "1. Validación cronológica", text: "2019–2022 · elegir el método", src: "Documental" },
            { id: "test", icon: Target, title: "2. Test final histórico", text: "2023 – jun. 2024 · medir una sola vez", src: "API en vivo" },
            { id: "optimizacion", icon: FlaskRound, title: "3. Optimización experimental", text: "Solo datos pretest · sin mejora material", src: "Documental" },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setTab(s.id)}
              aria-pressed={tab === s.id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left transition-all hover:shadow-[var(--shadow-lift)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep",
                tab === s.id ? "border-sky bg-white shadow-[var(--shadow-card)]" : "border-line bg-white/60",
              )}
            >
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tab === s.id ? "bg-deep text-white" : "bg-ice text-deep")}>
                <s.icon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block font-display text-sm font-semibold text-ink">{s.title}</span>
                <span className="block text-xs text-ink-muted">{s.text}</span>
                <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-sky-strong">
                  <FileText className="size-3" aria-hidden /> {s.src}
                </span>
              </span>
            </button>
          ))}
        </div>
      </Reveal>
      <section aria-label="Resultados de la etapa seleccionada">
        {tab === "validacion" && <Validation />}
        {tab === "test" && <TestFinal />}
        {tab === "optimizacion" && <Tuning />}
      </section>
      <ClassificationSupplementPanel />
      <RidgeEvaluationPanel />
    </>
  );
}
