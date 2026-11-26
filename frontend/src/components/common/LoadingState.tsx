import { Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface LoadingStateProps {
  label?: string;
  /** "skeleton" para bloques de contenido; "inline" para indicadores breves. */
  variant?: "skeleton" | "inline" | "chart";
  rows?: number;
  className?: string;
}

export function LoadingState({ label = "Cargando…", variant = "skeleton", rows = 3, className }: LoadingStateProps) {
  if (variant === "inline") {
    return (
      <div role="status" className={cn("flex items-center gap-2 text-sm text-ink-muted", className)}>
        <Loader2 className="size-4 animate-spin text-sky" aria-hidden />
        <span>{label}</span>
      </div>
    );
  }
  if (variant === "chart") {
    return (
      <div role="status" className={cn("flex h-64 items-end gap-2 px-2", className)}>
        <span className="sr-only">{label}</span>
        {[40, 65, 52, 80, 58, 72, 45, 68, 55, 76].map((h, i) => (
          <div key={i} className="skeleton flex-1 rounded-t-lg" style={{ height: `${h}%` }} aria-hidden />
        ))}
      </div>
    );
  }
  return (
    <div role="status" className={cn("space-y-3", className)}>
      <span className="sr-only">{label}</span>
      <Skeleton className="h-6 w-2/5" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className={cn("h-4", i % 2 ? "w-4/5" : "w-full")} />
      ))}
    </div>
  );
}
