import { useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronLeft, ChevronRight, LineChart as LineIcon, Table2 } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingState } from "@/components/common/LoadingState";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { STATION_ID, useObservations } from "@/hooks/use-api";
import { addDays, clampIso, formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DailyObservationOut, HourlyObservationOut, Resolution } from "@/services/api-types";

const WINDOWS: Record<Resolution, Array<{ days: number; label: string }>> = {
  daily: [
    { days: 14, label: "2 semanas" },
    { days: 30, label: "1 mes" },
    { days: 90, label: "3 meses" },
  ],
  hourly: [
    { days: 1, label: "3 días" },
    { days: 3, label: "5 días" },
  ],
};
const PAGE_SIZE = 24;
const MIN_COLOR = "#2F7FC4";
const MAX_COLOR = "#E85D75";
const HUMIDITY_COLOR = "#5E7290";

interface ObservationsPanelProps {
  emissionDate: string;
  coverageStart: string;
  coverageEnd: string;
}

/**
 * Observaciones SENAMHI alrededor de la fecha de emisión (`GET /observations`).
 * Incluye la fecha objetivo t+1 resaltada: es un registro histórico que el modelo no usó.
 */
export function ObservationsPanel({ emissionDate, coverageStart, coverageEnd }: ObservationsPanelProps) {
  const [resolution, setResolution] = useState<Resolution>("daily");
  const [windowDays, setWindowDays] = useState(14);
  const [view, setView] = useState<"chart" | "table">("chart");
  const [page, setPage] = useState(0);

  const end = clampIso(addDays(emissionDate, 1), coverageStart, coverageEnd);
  const start = clampIso(addDays(emissionDate, -windowDays), coverageStart, coverageEnd);
  const base = { station: STATION_ID, start_date: start, end_date: end, resolution };

  // Gráfico: una página de hasta 200 registros (los rangos ofrecidos caben en ella).
  const chartQuery = useObservations(view === "chart" ? { ...base, offset: 0, limit: 200 } : null);
  // Tabla: paginación real del servidor.
  const tableQuery = useObservations(view === "table" ? { ...base, offset: page * PAGE_SIZE, limit: PAGE_SIZE } : null);
  const query = view === "chart" ? chartQuery : tableQuery;
  // `keepPreviousData` puede conservar una página de otra resolución: solo se usa si coincide.
  const data = query.data?.resolution === resolution ? query.data : undefined;
  const target = addDays(emissionDate, 1);

  const changeResolution = (r: Resolution) => {
    setResolution(r);
    setWindowDays(WINDOWS[r][0].days);
    setPage(0);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Tabs value={resolution} onValueChange={(v) => changeResolution(v as Resolution)}>
          <TabsList aria-label="Resolución temporal">
            <TabsTrigger value="daily">Diaria</TabsTrigger>
            <TabsTrigger value="hourly">Horaria</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Ventana temporal">
          {WINDOWS[resolution].map((w) => (
            <Button
              key={w.days}
              type="button"
              size="sm"
              variant={windowDays === w.days ? "default" : "outline"}
              aria-pressed={windowDays === w.days}
              onClick={() => {
                setWindowDays(w.days);
                setPage(0);
              }}
            >
              {w.label}
            </Button>
          ))}
        </div>
        <div className="ml-auto flex gap-1" role="group" aria-label="Vista">
          <Button type="button" size="icon-sm" variant={view === "chart" ? "soft" : "ghost"} aria-pressed={view === "chart"} aria-label="Ver gráfico" onClick={() => setView("chart")}>
            <LineIcon aria-hidden />
          </Button>
          <Button type="button" size="icon-sm" variant={view === "table" ? "soft" : "ghost"} aria-pressed={view === "table"} aria-label="Ver tabla" onClick={() => setView("table")}>
            <Table2 aria-hidden />
          </Button>
        </div>
      </div>

      <p className="mb-3 text-xs text-ink-muted">
        Rango consultado: {formatDate(start, "medium")} – {formatDate(end, "medium")} · Fuente: {data?.source ?? "SENAMHI"}
      </p>

      {!data && !query.isError && <LoadingState variant="chart" label="Cargando observaciones" />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {data && data.items.length === 0 && (
        <EmptyState title="Sin registros en este rango" description="El archivo SENAMHI no contiene lecturas para estas fechas. Prueba otra ventana o fecha." />
      )}
      {data && data.items.length > 0 && view === "chart" && (
        <div className={cn("transition-opacity", query.isFetching && "opacity-60")}>
          {resolution === "daily" ? (
            <DailyChart items={data.items as DailyObservationOut[]} emission={emissionDate} target={target} />
          ) : (
            <HourlyChart items={data.items as HourlyObservationOut[]} emission={emissionDate} target={target} />
          )}
        </div>
      )}
      {data && data.items.length > 0 && view === "table" && (
        <div className={cn(query.isFetching && "opacity-60")}>
          <ObservationTable resolution={resolution} items={data.items} target={target} />
          <div className="mt-3 flex items-center justify-between text-xs text-ink-muted">
            <span>
              {data.offset + 1}–{Math.min(data.offset + data.limit, data.total)} de {data.total} registros
            </span>
            <div className="flex gap-1">
              <Button size="icon-sm" variant="outline" aria-label="Página anterior" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft aria-hidden />
              </Button>
              <Button
                size="icon-sm"
                variant="outline"
                aria-label="Página siguiente"
                disabled={data.offset + data.limit >= data.total}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight aria-hidden />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface TipPayload {
  name?: string;
  value?: number | null;
  color?: string;
  dataKey?: string;
}

function ObsTooltip({ active, payload, label, labelFormatter }: { active?: boolean; payload?: TipPayload[]; label?: string; labelFormatter: (l: string) => string }) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold text-ink">{labelFormatter(label)}</p>
      {payload
        .filter((p) => p.dataKey !== "range")
        .map((p) => (
          <p key={p.dataKey} className="flex items-center gap-2 tabular text-ink-soft">
            <span className="size-2 rounded-full" style={{ background: p.color }} aria-hidden />
            {p.name}: {p.value === null || p.value === undefined ? "dato no disponible" : formatNumber(p.value, 1)}
          </p>
        ))}
    </div>
  );
}

function DailyChart({ items, emission, target }: { items: DailyObservationOut[]; emission: string; target: string }) {
  const data = items.map((d) => ({
    ...d,
    range: d.temperature_min_c !== null && d.temperature_max_c !== null ? [d.temperature_min_c, d.temperature_max_c] : null,
  }));
  const hasTarget = items.some((d) => d.date === target);
  return (
    <figure aria-label="Temperaturas diarias mínima y máxima">
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -8 }}>
            <CartesianGrid vertical={false} stroke="#E6EEF7" />
            <XAxis dataKey="date" tickFormatter={(d: string) => formatDate(d, "short")} tickLine={false} axisLine={false} minTickGap={18} />
            <YAxis unit=" °C" tickLine={false} axisLine={false} width={56} />
            {hasTarget && <ReferenceArea x1={target} x2={target} fill="#B9DFFF" fillOpacity={0.5} ifOverflow="extendDomain" />}
            <ReferenceLine y={0} stroke="#1E4E8C" strokeDasharray="4 3" label={{ value: "0 °C", position: "insideTopLeft", fill: "#1E4E8C", fontSize: 11 }} />
            <ReferenceLine x={emission} stroke="#0F2747" strokeOpacity={0.5} label={{ value: "Emisión", position: "top", fill: "#0F2747", fontSize: 11 }} />
            <Tooltip content={<ObsTooltip labelFormatter={(l) => formatDate(l, "medium")} />} />
            <Area dataKey="range" fill="#EAF4FF" stroke="none" isAnimationActive={false} connectNulls={false} />
            <Line dataKey="temperature_max_c" name="Máxima (°C)" stroke={MAX_COLOR} strokeWidth={2} dot={{ r: 3 }} connectNulls={false} />
            <Line dataKey="temperature_min_c" name="Mínima (°C)" stroke={MIN_COLOR} strokeWidth={2} dot={{ r: 3 }} connectNulls={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded" style={{ background: MIN_COLOR }} aria-hidden /> Mínima horaria del día
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded" style={{ background: MAX_COLOR }} aria-hidden /> Máxima horaria del día
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-deep" aria-hidden /> Umbral de helada (0 °C)
        </span>
        {hasTarget && (
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-sm bg-frost" aria-hidden /> Fecha objetivo (registro no usado por el modelo)
          </span>
        )}
      </figcaption>
    </figure>
  );
}

function HourlyChart({ items, emission, target }: { items: HourlyObservationOut[]; emission: string; target: string }) {
  const data = items.map((h) => ({ ...h, ts: `${h.date} ${h.hour.slice(0, 5)}` }));
  const firstTarget = data.find((d) => d.date === target)?.ts;
  const lastTarget = [...data].reverse().find((d) => d.date === target)?.ts;
  const firstEmission = data.find((d) => d.date === emission)?.ts;
  return (
    <figure aria-label="Temperatura y humedad horarias">
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -8 }}>
            <CartesianGrid vertical={false} stroke="#E6EEF7" />
            <XAxis
              dataKey="ts"
              tickFormatter={(ts: string) => {
                const [d, h] = ts.split(" ");
                return h === "00:00" ? formatDate(d, "short") : h;
              }}
              tickLine={false}
              axisLine={false}
              minTickGap={24}
            />
            <YAxis unit=" °C" tickLine={false} axisLine={false} width={56} />
            {firstTarget && lastTarget && <ReferenceArea x1={firstTarget} x2={lastTarget} fill="#B9DFFF" fillOpacity={0.45} />}
            {firstEmission && <ReferenceLine x={firstEmission} stroke="#0F2747" strokeOpacity={0.4} label={{ value: "Emisión", position: "top", fontSize: 11, fill: "#0F2747" }} />}
            <ReferenceLine y={0} stroke="#1E4E8C" strokeDasharray="4 3" />
            <Tooltip content={<ObsTooltip labelFormatter={(l) => l} />} />
            <Line dataKey="temperature_c" name="Temperatura (°C)" stroke={MIN_COLOR} strokeWidth={2} dot={false} connectNulls={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded" style={{ background: MIN_COLOR }} aria-hidden /> Temperatura horaria
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-deep" aria-hidden /> 0 °C
        </span>
        {firstTarget && (
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-sm bg-frost" aria-hidden /> Fecha objetivo (registro no usado por el modelo)
          </span>
        )}
        <span style={{ color: HUMIDITY_COLOR }}>Humedad y precipitación disponibles en la vista de tabla.</span>
      </figcaption>
    </figure>
  );
}

function ObservationTable({ resolution, items, target }: { resolution: Resolution; items: Array<DailyObservationOut | HourlyObservationOut>; target: string }) {
  const na = <span className="text-ink-muted">—</span>;
  const n = (v: number | null, d = 1) => (v === null ? na : formatNumber(v, d));
  return (
    <div className="scrollbar-thin overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[620px] text-left text-xs">
        <caption className="sr-only">Observaciones SENAMHI de la estación IMATA</caption>
        <thead className="bg-snow text-ink-muted">
          {resolution === "daily" ? (
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Fecha</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Mín. °C</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Máx. °C</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Media °C</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Humedad %</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Lluvia mm</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Horas válidas</th>
            </tr>
          ) : (
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Fecha</th>
              <th scope="col" className="px-3 py-2 font-medium">Hora</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Temperatura °C</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Humedad %</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Lluvia mm</th>
            </tr>
          )}
        </thead>
        <tbody className="tabular text-ink">
          {resolution === "daily"
            ? (items as DailyObservationOut[]).map((d) => (
                <tr key={d.date} className={cn("border-t border-line/60", d.date === target && "bg-ice/70")}>
                  <th scope="row" className="px-3 py-2 font-normal">
                    {formatDate(d.date, "medium")}
                    {d.date === target && <span className="ml-1 text-[10px] text-deep">(objetivo)</span>}
                  </th>
                  <td className="px-3 py-2 text-right">{n(d.temperature_min_c)}</td>
                  <td className="px-3 py-2 text-right">{n(d.temperature_max_c)}</td>
                  <td className="px-3 py-2 text-right">{n(d.temperature_mean_c)}</td>
                  <td className="px-3 py-2 text-right">{n(d.humidity_mean_pct)}</td>
                  <td className="px-3 py-2 text-right">{n(d.precipitation_mm)}</td>
                  <td className={cn("px-3 py-2 text-right", d.valid_temperature_hours < 20 && "text-amber-ink")}>
                    {d.valid_temperature_hours}/{d.rows}
                  </td>
                </tr>
              ))
            : (items as HourlyObservationOut[]).map((h) => (
                <tr key={`${h.date}-${h.hour}`} className={cn("border-t border-line/60", h.date === target && "bg-ice/70")}>
                  <th scope="row" className="px-3 py-2 font-normal">{formatDate(h.date, "medium")}</th>
                  <td className="px-3 py-2">{h.hour.slice(0, 5)}</td>
                  <td className="px-3 py-2 text-right">{n(h.temperature_c)}</td>
                  <td className="px-3 py-2 text-right">{n(h.humidity_pct)}</td>
                  <td className="px-3 py-2 text-right">{n(h.precipitation_mm)}</td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}
