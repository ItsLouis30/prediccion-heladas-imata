import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-xl border border-line bg-snow px-3.5 text-sm text-ink tabular placeholder:text-ink-muted/70 transition-colors",
        "hover:border-frost focus-visible:border-sky focus-visible:bg-white focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-sky/25",
        "aria-[invalid=true]:border-coral aria-[invalid=true]:ring-coral/20 disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}
