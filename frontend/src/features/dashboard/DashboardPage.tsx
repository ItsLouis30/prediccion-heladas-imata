import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  CalendarSearch,
  CircleCheck,
  CircleSlash,
  Cpu,
  Database,
  ExternalLink,
  FlaskConical,
  HeartPulse,
  Lightbulb,
  LineChart,
  Mountain,
  Navigation,
  PawPrint,
  Snowflake,
  Thermometer,
  TrendingUp,
  WalletCards,
  Wheat,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { InfoTip } from "@/components/common/InfoTip";
import { Notice } from "@/components/common/Notice";
import { Reveal } from "@/components/common/Reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useHealth, useMetrics, useStation } from "@/hooks/use-api";
import { CONTEXT_FACTS, SENAMHI_SOURCE } from "@/lib/documented";
import { modelName } from "@/lib/features";
import { formatDate, formatInteger, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { HeroIllustration } from "./HeroIllustration";
import { V2HomePanel } from "@/features/multimodel/V2SciencePanels";

function Hero() {
  return (
    <section className="relative overflow-hidden rounded-[var(--radius-card)] bg-ice shadow-[var(--shadow-card)]" aria-labelledby="hero-title">
      <HeroIllustration className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/75 to-white/0 md:via-white/60" aria-hidden />
      <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.25fr_1fr] lg:p-12">
        <Reveal>
          <Badge tone="outline" className="bg-white/80 backdrop-blur">
            <Mountain aria-hidden /> Estación SENAMHI IMATA · Arequipa, Perú
          </Badge>
          <h1 id="hero-title" className="mt-5 max-w-2xl text-3xl font-semibold leading-[1.1] sm:text-5xl">
            Comprende las heladas de Imata a través de <span className="text-deep">datos e inteligencia artificial</span>.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
            Dos modelos de Machine Learning analizan registros oficiales: la logística estima la probabilidad de helada y Ridge experimental estima la mínima horaria del día siguiente.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/historica">
                <CalendarSearch aria-hidden /> Consultar una fecha histórica
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="bg-white/90">
              <Link to="/laboratorio">
                <FlaskConical aria-hidden /> Abrir el Laboratorio
              </Link>
            </Button>
          </div>
          <p className="mt-5 max-w-lg text-xs text-ink-muted">
            Análisis retrospectivo con fines académicos sobre el registro histórico. No es una alerta meteorológica oficial ni un pronóstico en tiempo real.
          </p>
        </Reveal>
        <Reveal delay={0.1} className="hidden items-end justify-end lg:flex">
          <div className="w-full max-w-xs rounded-3xl bg-white/85 p-5 shadow-[var(--shadow-lift)] backdrop-blur">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-strong">Las dos preguntas del sistema</p>
            <p className="mt-2 font-display text-lg font-semibold leading-snug text-ink">
              Con lo observado hasta la fecha de emisión, ¿habrá helada y qué mínima horaria estimará Ridge para la fecha siguiente?
            </p>
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-ice p-3">
              <Snowflake className="size-8 text-deep" aria-hidden />
              <p className="text-xs text-ink-soft">
                Respuestas: <strong className="text-ink">probabilidad y clase</strong> de helada, más una temperatura estimada e intervalo empírico.
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function StationTiles() {
  const { station, isPending, isError, error, refetch } = useStation();
  const health = useHealth();
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />;
  const tiles: Array<{ icon: LucideIcon; label: string; value: string; detail: string }> = station
    ? [
        { icon: Mountain, label: "Altitud", value: `${formatInteger(station.altitude_m)} m`, detail: "sobre el nivel del mar" },
        {
          icon: Navigation,
          label: "Ubicación",
          value: `${Math.abs(station.latitude).toFixed(2)}° S`,
          detail: `${Math.abs(station.longitude).toFixed(2)}° O · ${station.region}`,
        },
        {
          icon: Database,
          label: "Registro histórico",
          value: `${station.historical_start.slice(0, 4)}–${station.historical_end.slice(0, 4)}`,
          detail: `hasta ${formatDate(station.historical_end, "medium")}`,
        },
        {
          icon: Cpu,
          label: "Estado del sistema",
          value: health.data ? (health.data.model_loaded ? "Modelo activo" : "Modelo no disponible") : "Comprobando…",
          detail: health.data
            ? health.data.historical_data_available
              ? "Datos históricos disponibles"
              : "Datos históricos no cargados en el servidor"
            : "Consultando la API",
        },
      ]
    : [];
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {isPending
        ? Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="space-y-3">
              <Skeleton className="size-9 rounded-xl" />
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-3 w-3/4" />
            </Card>
          ))
        : tiles.map((t, i) => (
            <Reveal key={t.label} delay={0.05 * i}>
              <Card className="h-full transition-shadow hover:shadow-[var(--shadow-lift)]">
                <div className="flex items-center gap-2 text-sm text-ink-muted">
                  <span className="grid size-9 place-items-center rounded-xl bg-ice text-deep">
                    <t.icon className="size-[18px]" aria-hidden />
                  </span>
                  {t.label}
                </div>
                <p className="mt-3 font-display text-2xl font-semibold text-ink">{t.value}</p>
                <p className="mt-0.5 text-xs text-ink-muted">{t.detail}</p>
              </Card>
            </Reveal>
          ))}
    </div>
  );
}

function ProblemSection() {
  const impacts: Array<{ icon: LucideIcon; title: string; text: string; source: string; href: string }> = [
    { icon: HeartPulse, title: "Salud y bienestar", text: "El frío puede afectar especialmente a niñas y niños, personas adultas mayores y personas con enfermedades crónicas.", source: "MINSA", href: "https://www.gob.pe/68966-que-son-las-bajas-temperaturas-medidas-preventivas" },
    { icon: Wheat, title: "Agricultura", text: "Los efectos sobre un cultivo dependen de la intensidad y duración del frío, además de la especie y su etapa de desarrollo.", source: "SENAMHI", href: "https://idesep.senamhi.gob.pe/portalidesep/idesep_tema_atlas_helada.jsp" },
    { icon: PawPrint, title: "Ganadería", text: "La preparación ante bajas temperaturas incluye resguardo, alimento y atención especial para animales vulnerables.", source: "MIDAGRI", href: "https://www.gob.pe/institucion/agrorural/noticias/1377978-midagri-recomienda-acciones-para-contribuir-a-la-reduccion-de-impactos-frente-a-las-bajas-temperaturas" },
    { icon: WalletCards, title: "Economía familiar", text: "La agricultura y la ganadería son medios de vida de numerosas familias rurales; una afectación productiva puede repercutir en su bienestar.", source: "CENEPRED", href: "https://www.gob.pe/institucion/cenepred/campa%C3%B1as/67666-escenario-por-heladas-y-friajes-en-el-marco-del-plan-multisectorial-2025-2027" },
  ];
  return (
    <section aria-labelledby="problema" className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-[1fr_1.15fr]">
      <Reveal>
        <Card className="h-full">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-strong">La problemática</p>
          <h2 id="problema" className="mt-2 text-2xl font-semibold">
            El frío extremo es parte de la vida a más de 4 000 metros
          </h2>
          <div className="mt-4 space-y-3 text-sm leading-relaxed text-ink-soft">
            <p>
              Imata se ubica en el altiplano de Arequipa, a 4 475 m de altitud. En el registro SENAMHI usado para entrenar el modelo (2015–2022), el{" "}
              <strong className="text-ink">81,8 %</strong> de los 2 715 pares de días evaluables terminó con alguna lectura horaria de 0 °C o menos al día
              siguiente.
            </p>
            <p>
              Comprender en qué condiciones aparecen las heladas es un primer paso para estudiar su anticipación en la sierra peruana, en relación con el{" "}
              <strong className="text-ink">ODS 13: Acción por el clima</strong>.
            </p>
            <p>
              Este proyecto utiliza los registros horarios oficiales de SENAMHI para estudiar, con datos verificables, si las condiciones de un día
              permiten estimar una helada al día siguiente.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {[
              { icon: Thermometer, text: "Temperatura" },
              { icon: Mountain, text: "Sierra altoandina" },
              { icon: TrendingUp, text: "Evidencia con datos" },
            ].map((c) => (
              <Badge key={c.text} tone="neutral">
                <c.icon aria-hidden /> {c.text}
              </Badge>
            ))}
          </div>
        </Card>
      </Reveal>
      <Reveal delay={0.08}>
        <Card className="h-full bg-gradient-to-br from-white to-ice/60">
          <div className="flex items-center gap-1.5">
            <h3 className="text-lg font-semibold">Las heladas siguen siendo frecuentes en Imata</h3>
            <InfoTip>Cifras públicas del monitoreo SENAMHI difundidas por el INEI. Contextualizan el problema; no se usaron para entrenar ni validar el modelo.</InfoTip>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {CONTEXT_FACTS.map((f) => (
              <figure key={f.value + f.period} className="flex flex-col rounded-2xl border border-line bg-white p-4">
                <p className="font-display text-3xl font-semibold tabular text-deep">{f.value}</p>
                <p className="mt-1 text-sm text-ink">{f.label}</p>
                <p className="mt-1 text-xs font-medium text-ink-muted">{f.period}</p>
                <figcaption className="mt-auto pt-3 text-[11px] leading-snug text-ink-muted">
                  Fuente:{" "}
                  <a href={f.source.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-deep underline-offset-2 hover:underline">
                    {f.source.label}
                    <ExternalLink className="size-3" aria-hidden />
                    <span className="sr-only">(abre en una pestaña nueva)</span>
                  </a>
                </figcaption>
              </figure>
            ))}
          </div>
          <Notice tone="scope" className="mt-4">
            Estos recuentos de 2025 motivan el estudio, pero <strong className="text-ink">no validan</strong> las predicciones del modelo: el registro
            utilizado termina en junio de 2024 y la evaluación cubre 2023 – junio de 2024.
          </Notice>
        </Card>
      </Reveal>
      </div>
      <Reveal delay={0.12}>
        <div>
          <h3 className="text-lg font-semibold text-ink">¿Cómo afectan las heladas a la población?</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {impacts.map((impact) => <article key={impact.title} className="rounded-2xl border border-line bg-snow p-4"><div className="flex items-center gap-2"><span className="grid size-9 place-items-center rounded-xl bg-ice text-deep"><impact.icon className="size-5" aria-hidden /></span><h4 className="font-semibold text-ink">{impact.title}</h4></div><p className="mt-2 text-xs leading-relaxed text-ink-soft">{impact.text}</p><a href={impact.href} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-deep hover:underline">Fuente: {impact.source}<ExternalLink className="size-3" aria-hidden /></a></article>)}
          </div>
          <p className="mt-3 text-xs text-ink-muted">Son efectos potenciales generales. Imata V2 no estima daños sanitarios, agropecuarios ni económicos.</p>
        </div>
      </Reveal>
    </section>
  );
}

const CAPABILITIES: Array<{ icon: LucideIcon; title: string; text: string; to: string; cta: string }> = [
  { icon: Database, title: "Analizar observaciones", text: "Revisa temperaturas, humedad y lluvia registradas por SENAMHI, por día u hora.", to: "/historica", cta: "Ver registros" },
  { icon: CalendarSearch, title: "Predicciones retrospectivas", text: "Elige una fecha pasada y descubre qué habría estimado el modelo para el día siguiente.", to: "/historica", cta: "Consultar fecha" },
  { icon: FlaskConical, title: "Explorar condiciones", text: "Ingresa valores propios y observa cómo responde la probabilidad de helada.", to: "/laboratorio", cta: "Abrir Laboratorio" },
  { icon: Lightbulb, title: "Entender el modelo", text: "Descubre qué señales favorecen o desfavorecen la helada en cada resultado.", to: "/explicabilidad", cta: "Ver explicaciones" },
  { icon: LineChart, title: "Revisar aportes completos", text: "Visualiza las 12 contribuciones de logística y las 21 de Ridge para cada análisis.", to: "/explicabilidad", cta: "Explorar XAI" },
  { icon: BarChart3, title: "Evaluar resultados", text: "Consulta cómo rindió el modelo frente a métodos de referencia en datos nunca vistos.", to: "/evaluacion", cta: "Ver evaluación" },
];

function Capabilities() {
  return (
    <section aria-labelledby="capacidades">
      <Reveal className="mb-4">
        <h2 id="capacidades" className="text-xl font-semibold sm:text-2xl">
          Qué puedes hacer con Imata
        </h2>
        <p className="mt-1 text-sm text-ink-muted">Seis formas de explorar las heladas, sin necesidad de saber Machine Learning.</p>
      </Reveal>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {CAPABILITIES.map((c, i) => (
          <Reveal key={c.title} delay={0.04 * i}>
            <Link
              to={c.to}
              className="group flex h-full flex-col rounded-[var(--radius-card)] border border-line/70 bg-white p-5 shadow-[var(--shadow-card)] transition-all duration-200 hover:-translate-y-0.5 hover:border-frost hover:shadow-[var(--shadow-lift)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep"
            >
              <span className="grid size-11 place-items-center rounded-2xl bg-ice text-deep transition-colors group-hover:bg-deep group-hover:text-white">
                <c.icon className="size-5" aria-hidden />
              </span>
              <span className="mt-4 font-display text-base font-semibold text-ink">{c.title}</span>
              <span className="mt-1 flex-1 text-sm text-ink-soft">{c.text}</span>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-deep">
                {c.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { icon: Database, title: "Observaciones horarias", text: "Temperatura, humedad y lluvia de SENAMHI" },
    { icon: LineChart, title: "12 señales diarias", text: "Valores del día, de días previos y época del año" },
    { icon: Cpu, title: "Regresión logística", text: "Combina las señales con pesos aprendidos 2015–2022" },
    { icon: Snowflake, title: "Probabilidad + explicación", text: "Para el día siguiente, con sus factores" },
  ];
  return (
    <Card>
      <h2 className="text-lg font-semibold">Cómo funciona</h2>
      <ol className="mt-4 grid gap-3 md:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} className="relative flex items-start gap-3 rounded-2xl bg-snow p-4 md:flex-col">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-deep shadow-sm">
              <s.icon className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block text-xs text-ink-muted">Paso {i + 1}</span>
              <span className="block font-display text-sm font-semibold text-ink">{s.title}</span>
              <span className="mt-0.5 block text-xs text-ink-soft">{s.text}</span>
            </span>
            {i < steps.length - 1 && <ArrowRight className="absolute -right-3 top-1/2 hidden size-4 -translate-y-1/2 text-frost md:block" aria-hidden />}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function ModelSummary() {
  const metrics = useMetrics();
  if (metrics.isPending) {
    return (
      <Card className="space-y-4">
        <Skeleton className="h-6 w-1/3" />
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      </Card>
    );
  }
  if (metrics.isError) return <ErrorState error={metrics.error} title="Resumen del modelo no disponible" onRetry={() => void metrics.refetch()} />;
  const data = metrics.data;
  const main = data.results.find((r) => r.modelo === data.selected_before_test);
  const persistence = data.results.find((r) => r.modelo === "persistencia");
  const climatology = data.results.find((r) => r.modelo === "climatologia_mensual");
  if (!main) return null;
  const ranking = [...data.results].sort((a, b) => b.balanced_accuracy - a.balanced_accuracy);

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-strong">Resumen del modelo</p>
          <h2 className="mt-1 text-xl font-semibold">Probado con datos que nunca vio</h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            Test final con {formatInteger(main.n_test)} pares de días con fecha objetivo entre {formatDate(data.test_target_period[0], "medium")} y{" "}
            {formatDate(data.test_target_period[1], "medium")}, evaluado una sola vez.
          </p>
        </div>
        <Button asChild variant="soft" size="sm">
          <Link to="/evaluacion">
            Ver evaluación completa <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>
      <div className="mt-5 grid gap-3 lg:grid-cols-[1fr_1fr_1.3fr]">
        <div className="rounded-2xl bg-deep p-5 text-white">
          <p className="flex items-center gap-1 text-sm text-white/80">
            Balanced accuracy
            <InfoTip className="text-white/70 hover:bg-white/10 hover:text-white">
              Promedio del acierto en días con y sin helada en el conjunto de prueba. No es la probabilidad de acertar una predicción concreta.
            </InfoTip>
          </p>
          <p className="mt-2 font-display text-4xl font-semibold tabular">{formatNumber(main.balanced_accuracy, 3)}</p>
          {persistence && <p className="mt-1 text-xs text-white/80">Persistencia: {formatNumber(persistence.balanced_accuracy, 3)}</p>}
        </div>
        <div className="rounded-2xl bg-ice p-5">
          <p className="flex items-center gap-1 text-sm text-ink-soft">
            Brier score
            <InfoTip>Error de las probabilidades (0 es perfecto). Menor es mejor.</InfoTip>
          </p>
          <p className="mt-2 font-display text-4xl font-semibold tabular text-ink">{formatNumber(main.brier, 3)}</p>
          {climatology && <p className="mt-1 text-xs text-ink-muted">Climatología mensual: {formatNumber(climatology.brier, 3)}</p>}
        </div>
        <div className="rounded-2xl border border-line p-4">
          <p className="mb-2 text-sm font-medium text-ink">Balanced accuracy por método</p>
          <ul className="space-y-1.5">
            {ranking.map((r) => (
              <li key={r.modelo} className="grid grid-cols-[120px_1fr_44px] items-center gap-2 text-xs">
                <span className={cn("truncate", r.modelo === main.modelo ? "font-semibold text-ink" : "text-ink-soft")}>{modelName(r.modelo)}</span>
                <span className="h-2 rounded-full bg-ice" aria-hidden>
                  <span
                    className="block h-2 rounded-full"
                    style={{ width: `${r.balanced_accuracy * 100}%`, background: r.modelo === main.modelo ? "#1E4E8C" : "#B9DFFF" }}
                  />
                </span>
                <span className="text-right tabular text-ink">{formatNumber(r.balanced_accuracy, 3)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <p className="flex items-start gap-2 text-ink-soft">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-green-ink" aria-hidden />
          Detectó {main.tp} de {main.positivos_test} heladas y reconoció {main.tn} de {main.negativos_test} días sin helada.
        </p>
        <p className="flex items-start gap-2 text-ink-soft">
          <CircleSlash className="mt-0.5 size-4 shrink-0 text-coral-ink" aria-hidden />
          Cometió {main.fn} omisiones y {main.fp} falsas alarmas: no es un pronóstico perfecto.
        </p>
      </div>
    </Card>
  );
}

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <Hero />
      <V2HomePanel />
      <StationTiles />
      <ProblemSection />
      <Capabilities />
      <div className="grid gap-5 2xl:grid-cols-[1fr_1fr]">
        <ModelSummary />
        <HowItWorks />
      </div>
      <p className="text-xs text-ink-muted">
        Datos:{" "}
        <a href={SENAMHI_SOURCE.href} target="_blank" rel="noreferrer" className="text-deep underline-offset-2 hover:underline">
          {SENAMHI_SOURCE.label}
        </a>
        .
      </p>
    </div>
  );
}
