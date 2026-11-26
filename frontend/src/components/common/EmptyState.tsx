import type { ReactNode } from "react";
import { Snowflake } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon: Icon = Snowflake, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-2xl border border-dashed border-frost bg-snow/80 px-6 py-10 text-center", className)}>
      <span className="relative mb-4 grid size-14 place-items-center rounded-2xl bg-ice text-deep">
        <Icon className="size-7 animate-float" aria-hidden />
      </span>
      <p className="font-display text-base font-semibold text-ink">{title}</p>
      {description && <div className="mt-1.5 max-w-md text-sm text-ink-muted">{description}</div>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
