import { AlertTriangle, CalendarX2, CloudOff, DatabaseZap, FileWarning, RotateCw, ServerCrash, TimerOff } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isApiError, type ApiErrorKind } from "@/services/api-client";
import { cn } from "@/lib/utils";

const PRESETS: Record<ApiErrorKind, { title: string; icon: LucideIcon; hint?: string }> = {
  network: {
    title: "Sin conexión con la API",
    icon: CloudOff,
    hint: "Comprueba que el backend FastAPI esté en ejecución y que VITE_API_BASE_URL apunte a él.",
  },
  timeout: { title: "La consulta tardó demasiado", icon: TimerOff, hint: "El servidor puede estar ocupado leyendo datos históricos." },
  not_found: { title: "Sin observaciones para esa fecha", icon: CalendarX2, hint: "Prueba con otra fecha dentro de la cobertura." },
  validation: { title: "Revisa los datos ingresados", icon: FileWarning },
  unavailable: { title: "Recurso no disponible en el servidor", icon: DatabaseZap },
  server: { title: "Error del servidor", icon: ServerCrash },
  http: { title: "No se pudo completar la solicitud", icon: AlertTriangle },
};

interface ErrorStateProps {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  compact?: boolean;
  className?: string;
}

export function ErrorState({ error, title, onRetry, compact = false, className }: ErrorStateProps) {
  const kind: ApiErrorKind = isApiError(error) ? error.kind : "http";
  const preset = PRESETS[kind];
  const message = error instanceof Error ? error.message : "Ocurrió un error inesperado.";
  const Icon = preset.icon;
  const tone = kind === "validation" || kind === "not_found" ? "amber" : "coral";

  return (
    <div
      role="alert"
      className={cn(
        "flex gap-3 rounded-2xl border p-4",
        tone === "amber" ? "border-amber/40 bg-amber-soft/70" : "border-coral/30 bg-coral-soft/70",
        compact ? "items-center" : "items-start",
        className,
      )}
    >
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl bg-white", tone === "amber" ? "text-amber-ink" : "text-coral-ink")}>
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold text-ink">{title ?? preset.title}</p>
        <p className="mt-0.5 text-ink-soft">{message}</p>
        {!compact && preset.hint && <p className="mt-1 text-xs text-ink-muted">{preset.hint}</p>}
        {isApiError(error) && error.status && <p className="mt-1 text-xs text-ink-muted">Código HTTP {error.status}</p>}
      </div>
      {onRetry && (!isApiError(error) || error.retryable) && (
        <Button variant="outline" size="sm" onClick={onRetry} className="shrink-0">
          <RotateCw aria-hidden /> Reintentar
        </Button>
      )}
    </div>
  );
}
