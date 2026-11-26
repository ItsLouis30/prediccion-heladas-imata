import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** Ayuda contextual accesible: se abre con foco de teclado, toque o puntero. */
export function InfoTip({ children, label = "Más información", className }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <Tooltip delayDuration={150}>
      <TooltipTrigger
        type="button"
        aria-label={label}
        className={cn(
          "inline-grid size-5 shrink-0 cursor-help place-items-center rounded-full text-ink-muted transition-colors hover:bg-ice hover:text-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep",
          className,
        )}
      >
        <Info className="size-3.5" aria-hidden />
      </TooltipTrigger>
      <TooltipContent>{children}</TooltipContent>
    </Tooltip>
  );
}
