import type { ReactNode } from "react";
import { Info, ShieldAlert, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  info: { box: "border-frost bg-ice/70", icon: Info, iconClass: "text-deep" },
  caution: { box: "border-amber/40 bg-amber-soft/70", icon: TriangleAlert, iconClass: "text-amber-ink" },
  scope: { box: "border-line bg-snow", icon: ShieldAlert, iconClass: "text-ink-muted" },
} as const;

/** Aviso breve y contextual (alcance retrospectivo, simulación, imputación…). */
export function Notice({ children, tone = "info", title, className }: { children: ReactNode; tone?: keyof typeof TONES; title?: string; className?: string }) {
  const t = TONES[tone];
  const Icon = t.icon;
  return (
    <div className={cn("flex gap-2.5 rounded-2xl border px-3.5 py-3 text-xs leading-relaxed text-ink-soft sm:text-sm", t.box, className)}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", t.iconClass)} aria-hidden />
      <div>
        {title && <p className="font-semibold text-ink">{title}</p>}
        {children}
      </div>
    </div>
  );
}
