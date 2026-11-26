import { motion } from "motion/react";
import { Snowflake, Sun } from "lucide-react";
import { formatPercent, formatProbability } from "@/lib/format";
import { cn } from "@/lib/utils";

interface ProbabilityGaugeProps {
  probability: number;
  threshold: number;
  frostClass: number;
  size?: "md" | "lg";
  /** Marca el resultado como anterior mientras se calcula uno nuevo. */
  stale?: boolean;
}

/** Medidor semicircular de probabilidad de helada con el umbral marcado. */
export function ProbabilityGauge({ probability, threshold, frostClass, size = "lg", stale = false }: ProbabilityGaugeProps) {
  const p = Math.min(1, Math.max(0, probability));
  const radius = 80;
  const circumference = Math.PI * radius;
  const thresholdAngle = Math.PI * (1 - threshold);
  const tx = 100 + radius * Math.cos(thresholdAngle);
  const ty = 100 - radius * Math.sin(thresholdAngle);
  const isFrost = frostClass === 1;

  return (
    <figure className={cn("flex flex-col items-center transition-opacity", stale && "opacity-50")} aria-label={`Probabilidad de helada ${formatProbability(p)}`}>
      <div className={cn("relative", size === "lg" ? "w-64" : "w-48")}>
        <svg viewBox="0 0 200 116" className="w-full" aria-hidden>
          <defs>
            <linearGradient id="gauge-fill" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor="#B9DFFF" />
              <stop offset="60%" stopColor="#5DA9E9" />
              <stop offset="100%" stopColor="#1E4E8C" />
            </linearGradient>
          </defs>
          <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#EAF4FF" strokeWidth="16" strokeLinecap="round" />
          <motion.path
            d="M20 100 A80 80 0 0 1 180 100"
            fill="none"
            stroke="url(#gauge-fill)"
            strokeWidth="16"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: circumference * (1 - p) }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          />
          <line x1={tx} y1={ty} x2={100 + 62 * Math.cos(thresholdAngle)} y2={100 - 62 * Math.sin(thresholdAngle)} stroke="#0F2747" strokeWidth="2" strokeDasharray="3 2" />
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
          <span className={cn("font-display font-semibold tabular text-ink", size === "lg" ? "text-5xl" : "text-4xl")}>{formatProbability(p)}</span>
        </div>
      </div>
      <figcaption className="mt-3 flex flex-col items-center gap-2 text-center">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold",
            isFrost ? "bg-deep text-white" : "bg-amber-soft text-amber-ink",
          )}
        >
          {isFrost ? <Snowflake className="size-4" aria-hidden /> : <Sun className="size-4" aria-hidden />}
          {isFrost ? "Clasificado como helada" : "Clasificado como sin helada"}
        </span>
        <span className="text-xs text-ink-muted">
          Umbral de decisión: {formatPercent(threshold, 0)} (línea punteada)
        </span>
      </figcaption>
    </figure>
  );
}
