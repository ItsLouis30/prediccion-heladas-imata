import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ridgeFeatureLabel } from "@/lib/ridge-features";
import { formatSigned } from "@/lib/format";

/** Paleta divergente validada (CVD ΔE ≥ 12): azul = favorece helada, coral = la desfavorece. */
export const FAVOR_COLOR = "#2F7FC4";
export const OPPOSE_COLOR = "#E85D75";

export interface ContributionDatum {
  name: string;
  value: number;
  detail?: string;
}

interface ContributionChartProps {
  data: ContributionDatum[];
  /** Texto del eje, unidad mostrada en tooltip y etiquetas semánticas. */
  unitLabel?: string;
  valueUnit?: string;
  positiveLabel?: string;
  negativeLabel?: string;
  ariaLabel: string;
}

interface TipProps {
  active?: boolean;
  payload?: Array<{ payload: ContributionDatum }>;
  positiveLabel: string;
  negativeLabel: string;
  valueUnit: string;
}

function ContributionTooltip({ active, payload, positiveLabel, negativeLabel, valueUnit }: TipProps) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-ink">{ridgeFeatureLabel(d.name)}</p>
      <p className="mt-0.5 tabular text-ink-soft">
        {formatSigned(d.value, 3)} {valueUnit} · {d.value > 0 ? positiveLabel : d.value < 0 ? negativeLabel : "neutral"}
      </p>
      {d.detail && <p className="mt-0.5 text-ink-muted">{d.detail}</p>}
    </div>
  );
}

/** Etiqueta de valor al final de cada barra, a la derecha (+) o a la izquierda (−). */
function ValueLabel(props: { x?: number | string; y?: number | string; width?: number | string; height?: number | string; value?: unknown }) {
  const x = Number(props.x ?? 0);
  const y = Number(props.y ?? 0);
  const width = Number(props.width ?? 0);
  const height = Number(props.height ?? 0);
  const value = Number(props.value ?? 0);
  const left = Math.min(x, x + width);
  const right = Math.max(x, x + width);
  const positive = value >= 0;
  return (
    <text
      x={positive ? right + 6 : left - 6}
      y={y + height / 2}
      dy="0.35em"
      textAnchor={positive ? "start" : "end"}
      fill="#4A5F7D"
      fontSize={11}
      className="tabular"
    >
      {formatSigned(value, 2)}
    </text>
  );
}

/** Barras horizontales divergentes de aportes al logit (log-odds), no porcentajes. */
export function ContributionChart({
  data,
  unitLabel = "Aporte al logit (log-odds)",
  valueUnit = "log-odds",
  positiveLabel = "favorece helada",
  negativeLabel = "desfavorece helada",
  ariaLabel,
}: ContributionChartProps) {
  const sorted = [...data].sort((a, b) => b.value - a.value);
  const max = Math.max(0.5, ...sorted.map((d) => Math.abs(d.value)));
  // Margen extra para que las etiquetas de valor no choquen con los ejes.
  const limit = Math.ceil(max * 1.3 * 10) / 10;
  const domain = [-limit, limit];

  return (
    <figure role="img" aria-label={ariaLabel}>
      <div style={{ height: sorted.length * 34 + 48 }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={sorted} layout="vertical" margin={{ top: 4, right: 56, bottom: 20, left: 4 }} barCategoryGap={6}>
            <CartesianGrid horizontal={false} stroke="#E6EEF7" />
            <XAxis
              type="number"
              domain={domain}
              ticks={[-limit, -limit / 2, 0, limit / 2, limit]}
              tickFormatter={(v: number) => formatSigned(v, 1)}
              tickLine={false}
              axisLine={false}
              label={{ value: unitLabel, position: "insideBottom", offset: -12, fill: "#5E7290", fontSize: 12 }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={150}
              tickLine={false}
              axisLine={false}
              tickFormatter={(name: string) => ridgeFeatureLabel(name)}
              interval={0}
            />
            <ReferenceLine x={0} stroke="#0F2747" strokeOpacity={0.55} />
            <Tooltip
              cursor={{ fill: "#EAF4FF", opacity: 0.6 }}
              content={<ContributionTooltip positiveLabel={positiveLabel} negativeLabel={negativeLabel} valueUnit={valueUnit} />}
            />
            <Bar
              dataKey="value"
              radius={4}
              maxBarSize={18}
              isAnimationActive
              animationDuration={700}
              label={<ValueLabel />}
            >
              {sorted.map((d) => (
                <Cell key={d.name} fill={d.value >= 0 ? FAVOR_COLOR : OPPOSE_COLOR} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: FAVOR_COLOR }} aria-hidden /> Barra a la derecha (+): {positiveLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: OPPOSE_COLOR }} aria-hidden /> Barra a la izquierda (−): {negativeLabel}
        </span>
      </figcaption>
    </figure>
  );
}
