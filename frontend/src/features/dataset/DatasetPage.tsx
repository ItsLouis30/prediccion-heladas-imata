import { useMemo, useState, type ReactNode } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  ArrowRight, CheckCircle2, CloudRain, Database, ExternalLink, FileSpreadsheet,
  Filter, GitBranch, MapPin, Search, ShieldCheck, Snowflake, Thermometer,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Notice } from "@/components/common/Notice";
import { Reveal } from "@/components/common/Reveal";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FEATURES, FEATURE_GROUPS } from "@/lib/features";
import { EXTRA_LABELS } from "@/lib/ridge-features";
import { formatInteger, formatNumber } from "@/lib/format";
import metadata from "@/lib/dataset-metadata.json";

const BLUE = "#1E4E8C";
const SKY = "#5DA9E9";
const FROST = "#B9DFFF";

const ROLE_LABELS: Record<string, { label: string; tone: "neutral" | "outline" | "green" | "amber" }> = {
  construccion: { label: "Construye variables", tone: "green" },
  temporal: { label: "Referencia temporal", tone: "neutral" },
  identificador: { label: "Identificador", tone: "neutral" },
  referencia: { label: "Metadato", tone: "outline" },
  no_utilizada: { label: "No utilizada", tone: "amber" },
};

const EXTRA_FEATURES = [
  { id: "tmin_delta1", group: "Temperaturas anteriores", formula: "mínima(t) − mínima(t−1)", description: "Cambio de la mínima frente al día anterior." },
  { id: "tmin_delta2", group: "Temperaturas anteriores", formula: "mínima(t) − mínima(t−2)", description: "Cambio frente a dos días antes." },
  { id: "tmin_std3", group: "Estadísticas derivadas", formula: "desviación estándar de t, t−1 y t−2", description: "Variabilidad reciente de las mínimas." },
  { id: "temp_range_t", group: "Temperaturas del día", formula: "máxima(t) − mínima(t)", description: "Amplitud térmica del día de emisión." },
  { id: "rh_std3", group: "Humedad", formula: "desviación estándar de humedad de 3 días", description: "Variabilidad reciente de humedad media." },
  { id: "rain_sum3", group: "Precipitación", formula: "suma de lluvia de 3 días", description: "Acumulado móvil corto hasta t." },
  { id: "rain_sum7", group: "Precipitación", formula: "suma de lluvia de 7 días", description: "Acumulado móvil semanal hasta t." },
  { id: "hourly_temp_std_t", group: "Estadísticas derivadas", formula: "desviación estándar horaria de TEMP en t", description: "Variabilidad intradiaria de temperatura." },
  { id: "hourly_rh_std_t", group: "Humedad", formula: "desviación estándar horaria de HR en t", description: "Variabilidad intradiaria de humedad." },
] as const;

function ExternalAnchor({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium text-deep underline decoration-frost decoration-2 underline-offset-4 transition-colors hover:text-sky-strong">
      {children}<ExternalLink className="size-3.5" aria-hidden />
    </a>
  );
}

function StatCard({ value, label, detail, icon: Icon }: { value: string; label: string; detail: string; icon: typeof Database }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-ink-muted">{label}</p>
        <span className="grid size-8 place-items-center rounded-xl bg-ice text-deep"><Icon className="size-4" aria-hidden /></span>
      </div>
      <p className="mt-2 font-display text-2xl font-semibold tabular text-ink">{value}</p>
      <p className="mt-1 text-xs leading-relaxed text-ink-soft">{detail}</p>
    </div>
  );
}

function SourceSection() {
  const source = metadata.source;
  return (
    <Reveal>
      <Card className="overflow-hidden p-0">
        <div className="grid lg:grid-cols-[1.2fr_.8fr]">
          <div className="p-5 sm:p-7">
            <Badge tone="neutral"><ShieldCheck className="mr-1 size-3.5" />Fuente oficial verificada</Badge>
            <h2 className="mt-3 max-w-3xl text-2xl font-semibold">{source.name}</h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-soft">
              {source.publisher} publica observaciones horarias validadas de redes GBON/RBON. El proyecto usa la versión con corte al 30 de junio de 2024, identificada además por SHA-256 en el repositorio.
            </p>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <ExternalAnchor href={source.catalogUrl}>Catálogo oficial</ExternalAnchor>
              <ExternalAnchor href={source.downloadUrl}>Descargar CSV original</ExternalAnchor>
              <ExternalAnchor href={source.senamhiUrl}>Conocer SENAMHI</ExternalAnchor>
            </div>
            <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["Plataforma", source.platform], ["Formato", source.format], ["Licencia", source.license],
                ["Frecuencia", source.frequency], ["Cobertura", `${source.coverage[0]} – ${source.coverage[1]}`],
                ["Estaciones", source.stations.join(", ")], ["Fecha de corte", source.fileCutoff], ["Red de Imata", source.station.network],
              ].map(([term, value]) => <div key={term} className="rounded-xl bg-snow p-3"><dt className="text-xs text-ink-muted">{term}</dt><dd className="mt-1 font-medium text-ink">{value}</dd></div>)}
            </dl>
          </div>
          <div className="relative flex flex-col justify-center bg-gradient-to-br from-deep to-sky-strong p-6 text-white sm:p-8">
            <MapPin className="size-9 text-frost" aria-hidden />
            <p className="mt-4 text-sm text-white/75">Estación seleccionada</p>
            <h3 className="mt-1 text-3xl font-semibold text-white">Imata</h3>
            <p className="mt-2 text-sm leading-relaxed text-white/85">{source.station.district}, {source.station.province}, {source.station.department}</p>
            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-white/65">Coordenadas</dt><dd className="mt-1 tabular">{source.station.latitude}, {source.station.longitude}</dd></div>
              <div><dt className="text-white/65">Altitud</dt><dd className="mt-1 tabular">{formatInteger(source.station.altitudeM)} m s. n. m.</dd></div>
              <div><dt className="text-white/65">UBIGEO</dt><dd className="mt-1 tabular">{source.station.ubigeo}</dd></div>
              <div><dt className="text-white/65">Registros</dt><dd className="mt-1 tabular">{formatInteger(metadata.counts.imataRows)}</dd></div>
            </dl>
            <p className="mt-6 rounded-2xl bg-white/10 p-4 text-xs leading-relaxed text-white/85">
              Se eligió por su extensa serie horaria, elevada altitud y alta frecuencia histórica de temperaturas ≤0 °C, condiciones pertinentes para estudiar heladas meteorológicas en la sierra peruana.
            </p>
          </div>
        </div>
      </Card>
    </Reveal>
  );
}

function DataLevels() {
  const c = metadata.counts;
  const levels = [
    { title: "1. Fuente nacional", color: "bg-deep", stats: [
      [formatInteger(c.originalRows), "registros horarios"], [`${c.originalColumns}`, "columnas originales"], [`${c.originalStations}`, "estaciones"],
    ] },
    { title: "2. Estación Imata", color: "bg-sky-strong", stats: [
      [formatInteger(c.imataRows), "registros 2015–jun. 2024"], [formatInteger(c.pretestHourlyRows), "observaciones pretest"], ["0", "horas duplicadas pretest"],
    ] },
    { title: "3. Agregación diaria pretest", color: "bg-sky", stats: [
      [formatInteger(c.pretestCalendarDays), "fechas calendario"], [formatInteger(c.pretestValidDays), "días con ≥20 TEMP"], ["6", "resúmenes diarios base"],
    ] },
    { title: "4. Ejemplos supervisados", color: "bg-frost", dark: true, stats: [
      [formatInteger(c.trainExamples), "pares 2015–2022"], [formatInteger(c.testExamples), "pares test histórico"], [formatInteger(c.totalEligibleExamples), "pares elegibles totales"],
    ] },
  ];
  return (
    <Reveal delay={0.04}>
      <section aria-labelledby="niveles-datos">
        <div className="mb-4"><h2 id="niveles-datos" className="text-2xl font-semibold">Del registro horario al ejemplo de ML</h2><p className="mt-1 text-sm text-ink-soft">Cada nivel tiene una unidad distinta; no se mezclan filas horarias, días ni pares supervisados.</p></div>
        <div className="grid gap-3 lg:grid-cols-4">
          {levels.map((level, index) => (
            <div key={level.title} className={`relative overflow-hidden rounded-3xl p-5 ${level.color} ${level.dark ? "text-ink" : "text-white"}`}>
              <p className={`text-sm font-semibold ${level.dark ? "text-deep" : "text-white"}`}>{level.title}</p>
              <div className="mt-4 space-y-3">{level.stats.map(([value, label]) => <div key={label}><p className="font-display text-2xl font-semibold tabular">{value}</p><p className={`text-xs ${level.dark ? "text-ink-soft" : "text-white/75"}`}>{label}</p></div>)}</div>
              {index < levels.length - 1 && <ArrowRight className="absolute right-3 top-3 size-4 opacity-50 lg:hidden" aria-hidden />}
            </div>
          ))}
        </div>
      </section>
    </Reveal>
  );
}

function DictionaryTable() {
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("es");
    return q ? metadata.dictionary.filter((row) => Object.values(row).some((value) => String(value).toLocaleLowerCase("es").includes(q))) : metadata.dictionary;
  }, [query]);
  return (
    <Reveal>
      <Card>
        <CardHeader>
          <div><CardTitle>Diccionario de las 16 columnas originales</CardTitle><CardDescription>Ninguna fila horaria entra sin transformar al modelo: TEMP, HR y PP construyen los resúmenes y características.</CardDescription></div>
          <label className="relative block w-full sm:w-72"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden /><span className="sr-only">Buscar columna</span><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar columna, uso o unidad" className="pl-9" /></label>
        </CardHeader>
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead><tr className="border-b border-line text-xs text-ink-muted"><th className="p-3">Campo original</th><th className="p-3">Significado</th><th className="p-3">Tipo / unidad</th><th className="p-3">Rol</th><th className="p-3">Uso en Imata</th></tr></thead>
            <tbody>{rows.map((row) => { const role = ROLE_LABELS[row.role] ?? ROLE_LABELS.referencia; return <tr key={row.name} className="border-b border-line/70 align-top last:border-0"><td className="p-3"><code className="rounded bg-ice px-1.5 py-1 text-xs text-deep">{row.name}</code></td><td className="p-3"><p className="font-medium text-ink">{row.label}</p><p className="mt-0.5 max-w-sm text-xs text-ink-muted">{row.description}</p></td><td className="p-3 text-ink-soft">{row.type}<br/><span className="text-xs text-ink-muted">{row.unit}</span></td><td className="p-3"><Badge tone={role.tone}>{role.label}</Badge></td><td className="p-3 max-w-sm text-xs leading-relaxed text-ink-soft">{row.projectUse}</td></tr>; })}</tbody>
          </table>
          {!rows.length && <p className="py-8 text-center text-sm text-ink-muted">No hay columnas que coincidan con la búsqueda.</p>}
        </div>
      </Card>
    </Reveal>
  );
}

function DataPreview() {
  const [limit, setLimit] = useState(6);
  const columns = ["ID", "ESTACION", "FECHA", "HORA", "LONGITUD", "LATITUD", "ALTITUD", "TEMP", "HR", "PP", "RED", "DEPARTAMENTO", "PROVINCIA", "DISTRITO", "UBIGEO", "FECHA_CORTE"] as const;
  return (
    <Reveal>
      <Card>
        <CardHeader>
          <div><CardTitle>Muestra real de Imata</CardTitle><CardDescription>Primeras observaciones del 01-01-2015, anteriores al test. El navegador recibe solo estas 12 filas, no el CSV completo.</CardDescription></div>
          <label className="flex items-center gap-2 text-xs text-ink-muted"><Filter className="size-4" aria-hidden />Filas<select value={limit} onChange={(event) => setLimit(Number(event.target.value))} className="rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink"><option value={6}>6</option><option value={12}>12</option></select></label>
        </CardHeader>
        <div className="scrollbar-thin overflow-x-auto"><table className="w-full min-w-[1540px] text-left text-sm"><thead><tr className="border-b border-line text-xs text-ink-muted">{columns.map((column) => <th key={column} className="p-3">{column}</th>)}</tr></thead><tbody>{metadata.sample.slice(0, limit).map((row) => <tr key={row.ID} className="border-b border-line/70 last:border-0">{columns.map((column) => <td key={column} className="whitespace-nowrap p-3 tabular text-ink-soft">{row[column] ?? "—"}</td>)}</tr>)}</tbody></table></div>
        <p className="mt-4 text-xs text-ink-muted">TEMP en °C, HR en %, PP en mm. HORA conserva el formato HHMMSS del archivo. <ExternalAnchor href={metadata.source.downloadUrl}>Consultar archivo completo</ExternalAnchor></p>
      </Card>
    </Reveal>
  );
}

function CompactTooltip({ active, payload, label, suffix = "" }: { active?: boolean; payload?: Array<{ name: string; value: number; color?: string }>; label?: string; suffix?: string }) {
  if (!active || !payload?.length) return null;
  return <div className="rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-lg"><p className="font-semibold text-ink">{label}</p>{payload.map((item) => <p key={item.name} className="tabular text-ink-soft">{item.name}: {formatNumber(item.value, 2)}{suffix}</p>)}</div>;
}

function EdaSection() {
  const eda = metadata.eda;
  const classes = [
    { name: "Helada", value: metadata.counts.trainingFrost, fill: BLUE },
    { name: "Sin helada", value: metadata.counts.trainingNoFrost, fill: FROST },
  ];
  const missing = eda.missingPretest.filter((row) => row.missing > 0);
  return (
    <Reveal>
      <section aria-labelledby="eda-title" className="space-y-4">
        <div><Badge tone="outline">Solo pretest · 2015–2022</Badge><h2 id="eda-title" className="mt-2 text-2xl font-semibold">Análisis exploratorio congelado</h2><p className="mt-1 text-sm text-ink-soft">Los gráficos provienen del JSON precomputado; visitar la página no recalcula el EDA ni consulta el test.</p></div>
        <div className="grid gap-4 xl:grid-cols-2">
          <Card><CardHeader><div><CardTitle>Distribución horaria de temperatura</CardTitle><CardDescription>{formatInteger(metadata.counts.pretestHourlyRows)} filas pretest; se excluyen valores ausentes de cada histograma.</CardDescription></div></CardHeader><div className="h-72"><ResponsiveContainer><BarChart data={eda.temperatureHistogram}><CartesianGrid vertical={false} stroke="#E6EEF7"/><XAxis dataKey="label" tickLine={false} axisLine={false} angle={-35} textAnchor="end" height={58}/><YAxis tickLine={false} axisLine={false}/><Tooltip content={<CompactTooltip suffix=" observaciones"/>}/><Bar name="Temperatura" dataKey="count" fill={SKY} radius={[5,5,0,0]} animationDuration={600}/></BarChart></ResponsiveContainer></div><p className="mt-2 text-xs text-ink-muted">Cada barra agrupa lecturas TEMP en °C; la masa bajo 0 °C ilustra la frecuencia de condiciones de helada en las observaciones horarias.</p></Card>
          <Card><CardHeader><div><CardTitle>Heladas por mes objetivo</CardTitle><CardDescription>Etiqueta real de los {formatInteger(metadata.counts.trainExamples)} pares de entrenamiento.</CardDescription></div></CardHeader><div className="h-72"><ResponsiveContainer><BarChart data={eda.frostByTargetMonth}><CartesianGrid vertical={false} stroke="#E6EEF7"/><XAxis dataKey="month" tickLine={false} axisLine={false}/><YAxis tickLine={false} axisLine={false}/><Tooltip content={<CompactTooltip suffix=" ejemplos"/>}/><Bar name="Con helada" dataKey="frost" fill={BLUE} radius={[5,5,0,0]} animationDuration={600}/></BarChart></ResponsiveContainer></div><p className="mt-2 text-xs text-ink-muted">Se usa el mes de t+1, no el mes de emisión. La estacionalidad motiva los componentes seno y coseno.</p></Card>
          <Card><CardHeader><div><CardTitle>Mínima diaria a lo largo del año</CardTitle><CardDescription>Mediana y rango intercuartílico de días con ≥20 lecturas TEMP.</CardDescription></div></CardHeader><div className="h-72"><ResponsiveContainer><LineChart data={eda.seasonalDailyMinimum}><CartesianGrid stroke="#E6EEF7"/><XAxis dataKey="month" tickLine={false} axisLine={false}/><YAxis unit=" °C" tickLine={false} axisLine={false}/><Tooltip content={<CompactTooltip suffix=" °C"/>}/><Legend/><Line name="Percentil 25" dataKey="q25" stroke={FROST} strokeWidth={2} dot={false}/><Line name="Mediana" dataKey="median" stroke={BLUE} strokeWidth={3}/><Line name="Percentil 75" dataKey="q75" stroke={SKY} strokeWidth={2} dot={false}/></LineChart></ResponsiveContainer></div><p className="mt-2 text-xs text-ink-muted">Describe el ciclo anual observado; no es un pronóstico ni una tendencia climática.</p></Card>
          <Card><CardHeader><div><CardTitle>Distribución de clases de entrenamiento</CardTitle><CardDescription>La clase helada es mayoritaria; por eso accuracy sola sería insuficiente.</CardDescription></div></CardHeader><div className="grid items-center gap-3 sm:grid-cols-[1fr_1fr]"><div className="h-64"><ResponsiveContainer><PieChart><Pie data={classes} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={3}>{classes.map((entry) => <Cell key={entry.name} fill={entry.fill}/>)}</Pie><Tooltip content={<CompactTooltip suffix=" ejemplos"/>}/><Legend/></PieChart></ResponsiveContainer></div><div className="space-y-3">{classes.map((entry) => <div key={entry.name} className="rounded-2xl bg-snow p-4"><p className="text-xs text-ink-muted">{entry.name}</p><p className="mt-1 font-display text-2xl font-semibold tabular">{formatInteger(entry.value)}</p><p className="text-xs text-ink-soft">{formatNumber(100 * entry.value / metadata.counts.trainExamples, 1)} %</p></div>)}</div></div><p className="mt-2 text-xs text-ink-muted">La evaluación prioriza balanced accuracy, recall, especificidad, F1 por clase y Brier, además de accuracy.</p></Card>
          <Card><CardHeader><div><CardTitle>Humedad horaria</CardTitle><CardDescription>Distribución de HR pretest en intervalos de 10 puntos porcentuales.</CardDescription></div></CardHeader><div className="h-64"><ResponsiveContainer><BarChart data={eda.humidityHistogram}><CartesianGrid vertical={false} stroke="#E6EEF7"/><XAxis dataKey="label" tickLine={false} axisLine={false} angle={-35} textAnchor="end" height={55}/><YAxis tickLine={false} axisLine={false}/><Tooltip content={<CompactTooltip suffix=" observaciones"/>}/><Bar name="Humedad" dataKey="count" fill={SKY} radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div></Card>
          <Card><CardHeader><div><CardTitle>Precipitación horaria</CardTitle><CardDescription>Categorías de PP pretest; la escala es logarítmica por la gran cantidad de ceros.</CardDescription></div></CardHeader><div className="h-64"><ResponsiveContainer><BarChart data={eda.rainCategories}><CartesianGrid vertical={false} stroke="#E6EEF7"/><XAxis dataKey="label" tickLine={false} axisLine={false}/><YAxis scale="log" domain={[1, "auto"]} allowDataOverflow tickLine={false} axisLine={false}/><Tooltip content={<CompactTooltip suffix=" observaciones"/>}/><Bar name="Precipitación" dataKey="count" fill={BLUE} radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div></Card>
        </div>
        <div className="grid gap-4 xl:grid-cols-[.72fr_1.28fr]">
          <Card><CardHeader><div><CardTitle>Valores faltantes pretest</CardTitle><CardDescription>Solo se listan campos con al menos un valor ausente.</CardDescription></div></CardHeader><div className="space-y-4">{missing.map((row) => <div key={row.name}><div className="flex justify-between gap-3 text-sm"><code className="text-deep">{row.name}</code><span className="tabular text-ink-soft">{formatInteger(row.missing)} · {formatNumber(row.percent, 2)} %</span></div><div className="mt-1 h-2 overflow-hidden rounded-full bg-ice"><div className="h-full rounded-full bg-sky-strong" style={{width:`${Math.max(row.percent, .5)}%`}}/></div></div>)}</div><p className="mt-5 text-xs text-ink-muted">Los campos de identificación y ubicación no presentan faltantes. Los modelos imputan características, no filas horarias crudas.</p></Card>
          <Card><CardHeader><div><CardTitle>Correlación entre las 12 características</CardTitle><CardDescription>Pearson sobre los pares pretest elegibles. Asociación predictiva, no causalidad.</CardDescription></div></CardHeader><div className="scrollbar-thin overflow-x-auto"><table className="mx-auto border-separate border-spacing-1 text-[10px]"><thead><tr><th/><>{eda.correlationFeatures.map((name) => <th key={name} className="h-20 w-8 [writing-mode:vertical-rl] text-ink-muted">{name}</th>)}</></tr></thead><tbody>{eda.correlationFeatures.map((rowName, i) => <tr key={rowName}><th className="pr-2 text-right font-normal text-ink-muted">{rowName}</th>{eda.correlationMatrix[i].map((value, j) => { const number = value ?? 0; const positive = number >= 0; return <td key={`${rowName}-${j}`} title={`${rowName} × ${eda.correlationFeatures[j]}: ${formatNumber(number, 3)}`} className="size-8 rounded text-center tabular" style={{backgroundColor: positive ? `rgb(30 78 140 / ${.08 + Math.abs(number)*.72})` : `rgb(232 93 117 / ${.08 + Math.abs(number)*.62})`, color: Math.abs(number) > .55 ? "white" : "#0f2747"}}>{formatNumber(number, 1)}</td>; })}</tr>)}</tbody></table></div><div className="mt-4 flex items-center justify-end gap-3 text-xs text-ink-muted"><span className="size-3 rounded bg-coral/60"/>Negativa <span className="size-3 rounded bg-deep/70"/>Positiva</div></Card>
        </div>
      </section>
    </Reveal>
  );
}

function QualityFlow() {
  const c = metadata.counts;
  const steps = [
    ["Seleccionar Imata", `${formatInteger(c.originalRows)} → ${formatInteger(c.imataRows)} filas`],
    ["Ordenar fecha y hora", `${formatInteger(c.pretestDuplicateStationHours)} duplicados estación-hora pretest`],
    ["Agregar por día", `${formatInteger(c.pretestHourlyRows)} lecturas → ${formatInteger(c.pretestCalendarDays)} días`],
    ["Validar cobertura", `mínimo 20 TEMP; ${formatInteger(c.pretestValidDays)} días válidos`],
    ["Crear pares t → t+1", `${formatInteger(c.supervisedExamples)} ejemplos consecutivos pretest`],
    ["Pipeline por partición", "imputación mediana y escalado aprendidos solo con train"],
  ];
  return (
    <Reveal>
      <Card>
        <CardHeader><div><CardTitle>Calidad y preprocesamiento real</CardTitle><CardDescription>Transformaciones implementadas en `features.py` y en los pipelines serializados.</CardDescription></div></CardHeader>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{steps.map(([title, detail], index) => <div key={title} className="relative rounded-2xl border border-line bg-snow p-4"><span className="grid size-7 place-items-center rounded-full bg-deep text-xs font-semibold text-white">{index + 1}</span><h3 className="mt-3 text-sm font-semibold">{title}</h3><p className="mt-1 text-xs leading-relaxed text-ink-soft">{detail}</p></div>)}</div>
        <Notice className="mt-4">Los rezagos representan días calendario. La mediana del imputador y los parámetros del escalador se ajustaron dentro de cada fold o únicamente con entrenamiento definitivo; nunca con el test.</Notice>
      </Card>
    </Reveal>
  );
}

function FeatureEngineering() {
  return (
    <Reveal>
      <section aria-labelledby="features-title" className="space-y-4">
        <div><h2 id="features-title" className="text-2xl font-semibold">Ingeniería de características</h2><p className="mt-1 text-sm text-ink-soft">Logística utiliza 12 variables; Ridge experimental reutiliza esas 12 y añade 9 derivadas.</p></div>
        <div className="grid gap-4 xl:grid-cols-2">
          <Card><CardHeader><div><CardTitle>Regresión logística · 12 características</CardTitle><CardDescription>Orden congelado en el pipeline oficial.</CardDescription></div></CardHeader><div className="space-y-4">{FEATURE_GROUPS.map((group) => <div key={group.id}><h3 className="text-sm font-semibold text-deep">{group.title}</h3><p className="mb-2 text-xs text-ink-muted">{group.description}</p><div className="grid gap-2 sm:grid-cols-2">{group.fields.map((name) => { const item = FEATURES[name]; return <div key={name} className="rounded-xl border border-line bg-snow p-3"><div className="flex items-start justify-between gap-2"><p className="text-sm font-medium">{item.label}</p><code className="text-[10px] text-deep">{name}</code></div><p className="mt-1 text-xs leading-relaxed text-ink-soft">{item.help}</p><p className="mt-1 text-[11px] text-ink-muted">{item.unit}</p></div>; })}</div></div>)}</div></Card>
          <Card><CardHeader><div><CardTitle>Ridge experimental · 21 características</CardTitle><CardDescription>Las 12 compartidas de la logística más estas 9 señales predefinidas.</CardDescription></div></CardHeader><div className="space-y-2">{EXTRA_FEATURES.map((item) => { const [label, unit] = EXTRA_LABELS[item.id]; return <div key={item.id} className="rounded-2xl border border-line bg-snow p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{label}</p><div className="flex gap-2"><Badge tone="outline">{item.group}</Badge><code className="text-[10px] text-deep">{item.id}</code></div></div><p className="mt-1 text-xs text-ink-soft">{item.description}</p><p className="mt-1 text-[11px] text-ink-muted">{item.formula} · {unit}</p></div>; })}</div></Card>
        </div>
        <Card><div className="grid gap-4 md:grid-cols-3"><div><p className="text-xs text-ink-muted">Rezago</p><p className="mt-1 text-sm font-medium">Si t es 10 de julio, `tmin_lag1` procede del 9 de julio y `tmin_lag7` del 3 de julio.</p></div><div><p className="text-xs text-ink-muted">Amplitud térmica</p><p className="mt-1 text-sm font-medium">Con máxima 12 °C y mínima −4 °C, `temp_range_t` = 16 °C.</p></div><div><p className="text-xs text-ink-muted">Estacionalidad</p><p className="mt-1 text-sm font-medium">Seno y coseno codifican el día del año sin crear un salto artificial entre diciembre y enero.</p></div></div></Card>
      </section>
    </Reveal>
  );
}

function TargetsAndTimeline() {
  return (
    <Reveal>
      <section className="space-y-4">
        <div className="grid gap-4 xl:grid-cols-2">
          <Card><CardHeader><div><CardTitle>Dos variables objetivo</CardTitle><CardDescription>Ambas usan la mínima de las observaciones horarias de t+1.</CardDescription></div></CardHeader><div className="grid gap-3 sm:grid-cols-2"><div className="rounded-2xl bg-ice p-4"><Snowflake className="size-6 text-deep"/><h3 className="mt-3 text-sm font-semibold">Clasificación binaria</h3><p className="mt-2 text-xs leading-relaxed text-ink-soft"><strong>Clase 1:</strong> mínima ≤0 °C. <strong>Clase 0:</strong> mínima &gt;0 °C.</p></div><div className="rounded-2xl bg-snow p-4"><Thermometer className="size-6 text-sky-strong"/><h3 className="mt-3 text-sm font-semibold">Regresión numérica</h3><p className="mt-2 text-xs leading-relaxed text-ink-soft">Ridge estima la mínima horaria de t+1 en °C; conserva validación pretest experimental.</p></div></div><div className="mt-4 flex items-center gap-2 rounded-2xl border border-line p-4 text-center"><div className="flex-1"><p className="text-xs text-ink-muted">Día t</p><p className="mt-1 text-sm font-semibold">X disponibles</p></div><ArrowRight className="size-5 text-sky-strong"/><div className="flex-1"><p className="text-xs text-ink-muted">Día t+1</p><p className="mt-1 text-sm font-semibold">y observada</p></div></div><p className="mt-3 text-xs text-ink-muted">Las observaciones de t+1 definen la etiqueta retrospectiva, pero nunca se usan como entradas para producir la estimación.</p></Card>
          <Card><CardHeader><div><CardTitle>División temporal, no aleatoria</CardTitle><CardDescription>Respeta el orden del tiempo y evita que información futura entre al ajuste.</CardDescription></div></CardHeader><div className="relative mt-4 h-5 overflow-hidden rounded-full bg-snow"><div className="absolute inset-y-0 left-0 w-[55%] bg-deep"/><div className="absolute inset-y-0 left-[55%] w-[20%] bg-sky"/><div className="absolute inset-y-0 left-[75%] right-0 bg-frost"/></div><div className="mt-3 grid grid-cols-3 gap-2 text-xs"><div><span className="mb-1 block size-2 rounded-full bg-deep"/><strong>2015–2018</strong><p className="text-ink-muted">Base inicial</p></div><div><span className="mb-1 block size-2 rounded-full bg-sky"/><strong>2019–2022</strong><p className="text-ink-muted">4 folds crecientes</p></div><div><span className="mb-1 block size-2 rounded-full bg-frost"/><strong>2023–jun. 2024</strong><p className="text-ink-muted">Test final logística</p></div></div><div className="mt-5 space-y-2">{metadata.periods.folds.map((fold) => <div key={fold.year} className="grid grid-cols-[48px_1fr_auto] items-center gap-3 rounded-xl bg-snow px-3 py-2 text-xs"><strong>{fold.year}</strong><div className="h-2 overflow-hidden rounded-full bg-ice"><div className="h-full rounded-full bg-deep" style={{width:`${100 * fold.train / metadata.counts.trainExamples}%`}}/></div><span className="tabular text-ink-soft">{formatInteger(fold.train)} train · {fold.validation} valid.</span></div>)}</div><p className="mt-4 text-xs text-ink-muted">La logística sí posee test final independiente de 545 pares. Ridge se reporta solo mediante validación pretest; no se igualan ambos protocolos.</p></Card>
        </div>
      </section>
    </Reveal>
  );
}

function PipelineFlow() {
  const steps = ["Dataset SENAMHI", "Selección de Imata", "Limpieza y validación", "Agregación diaria", "X e y", "Partición temporal", "Pipelines", "Evaluación"];
  return (
    <Reveal><Card><CardHeader><div><CardTitle>Flujo reproducible del dataset</CardTitle><CardDescription>La separación temporal ocurre antes de aprender imputación, escalado o parámetros.</CardDescription></div></CardHeader><div className="flex flex-wrap items-center justify-center gap-2">{steps.map((step, index) => <div key={step} className="contents"><div className="rounded-2xl border border-line bg-snow px-4 py-3 text-center text-xs font-medium text-ink"><span className="mb-1 block text-[10px] text-sky-strong">{String(index + 1).padStart(2,"0")}</span>{step}</div>{index < steps.length - 1 && <ArrowRight className="size-4 shrink-0 text-sky-strong" aria-hidden/>}</div>)}</div><div className="mt-5 grid gap-3 sm:grid-cols-3"><p className="rounded-xl bg-green-soft p-3 text-xs text-green-ink"><CheckCircle2 className="mr-1 inline size-4"/>Rezagos solo desde fechas anteriores.</p><p className="rounded-xl bg-green-soft p-3 text-xs text-green-ink"><CheckCircle2 className="mr-1 inline size-4"/>Transformaciones ajustadas con train.</p><p className="rounded-xl bg-green-soft p-3 text-xs text-green-ink"><CheckCircle2 className="mr-1 inline size-4"/>Test fuera de EDA y selección.</p></div></Card></Reveal>
  );
}

function SourcesAndLimits() {
  return (
    <Reveal>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card><CardHeader><div><CardTitle>Fuentes y reproducibilidad</CardTitle><CardDescription>El artefacto mostrado se regenera desde la copia oficial cuyo hash está congelado.</CardDescription></div></CardHeader><ul className="space-y-3 text-sm"><li><ExternalAnchor href={metadata.source.catalogUrl}>Catálogo y licencia ODC-By</ExternalAnchor></li><li><ExternalAnchor href={metadata.source.downloadUrl}>CSV original auditado</ExternalAnchor></li><li><ExternalAnchor href={metadata.source.senamhiUrl}>Institución responsable</ExternalAnchor></li><li className="rounded-xl bg-snow p-3 text-xs text-ink-soft"><code>scripts/data/descargar_datos.py</code> verifica tamaño, MD5 y SHA-256.</li><li className="rounded-xl bg-snow p-3 text-xs text-ink-soft"><code>scripts/data/generar_metadata_dataset_frontend.py</code> genera este JSON usando EDA pretest.</li><li className="rounded-xl bg-snow p-3 text-xs text-ink-soft">Notebooks 02–04 documentan recolección, preparación y división cronológica.</li></ul></Card>
        <Card><CardHeader><div><CardTitle>Alcance y limitaciones</CardTitle><CardDescription>Qué permite y qué no permite afirmar este conjunto de datos.</CardDescription></div></CardHeader><ul className="space-y-3 text-sm text-ink-soft">{[
          "Representa una estación específica de alta montaña; no generaliza por sí sola a todo el Perú.",
          "La copia auditada termina en junio de 2024 y depende de la disponibilidad y calidad de lecturas horarias.",
          "La etiqueta usa la mínima de observaciones horarias, no una mínima continua entre lecturas.",
          "Los faltantes y la interrupción extensa de 2016 reducen los días elegibles.",
          "No contiene etiquetas de daños agrícolas, sanitarios ni económicos.",
          "La zona horaria y latencia de publicación no están confirmadas para operación en tiempo real.",
        ].map((item) => <li key={item} className="flex gap-2"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-sky-strong"/>{item}</li>)}</ul></Card>
      </div>
    </Reveal>
  );
}

export default function DatasetPage() {
  const c = metadata.counts;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Ciclo de vida · datos" title="Dataset" description="Procedencia, estructura, calidad y transformación de los datos que sostienen Imata Multimodelo V2." />
      <SourceSection />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={FileSpreadsheet} value={formatInteger(c.originalRows)} label="Registros originales" detail={`${c.originalColumns} columnas · ${c.originalStations} estaciones`} />
        <StatCard icon={MapPin} value={formatInteger(c.imataRows)} label="Observaciones de Imata" detail="Serie horaria completa auditada" />
        <StatCard icon={GitBranch} value={formatInteger(c.trainExamples)} label="Pares de entrenamiento" detail={`${formatInteger(c.trainingFrost)} helada · ${formatInteger(c.trainingNoFrost)} sin helada`} />
        <StatCard icon={CloudRain} value={`${c.logisticFeatures} + 9`} label="Características" detail={`${c.logisticFeatures} logística · ${c.ridgeFeatures} Ridge`} />
      </div>
      <DataLevels />
      <DictionaryTable />
      <DataPreview />
      <EdaSection />
      <QualityFlow />
      <FeatureEngineering />
      <TargetsAndTimeline />
      <PipelineFlow />
      <SourcesAndLimits />
    </div>
  );
}
