import { NavLink, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { NAV_ITEMS } from "@/app/navigation";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-10", className)} aria-hidden>
      <rect width="64" height="64" rx="18" fill="#1E4E8C" />
      <path d="M8 48 24 25l8 11 7-9 17 21z" fill="#B9DFFF" />
      <path d="m24 25 5 7-3 3-2-4-3 4-2-3z" fill="#F8FBFF" />
      <g stroke="#F8FBFF" strokeWidth="2.6" strokeLinecap="round">
        <path d="M46 9v13M40 12.5l12 6M40 18.5l12-6" />
      </g>
    </svg>
  );
}

/** Barra lateral estrecha de escritorio, inspirada en la referencia visual. */
export function Sidebar() {
  const { pathname } = useLocation();
  return (
    <aside className="sticky top-4 hidden h-[calc(100dvh-2rem)] w-[84px] shrink-0 flex-col items-center rounded-[28px] bg-white py-5 shadow-[var(--shadow-card)] lg:flex">
      <NavLink to="/" aria-label="Imata, inicio" className="rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep">
        <BrandMark />
      </NavLink>
      <nav aria-label="Navegación principal" className="mt-10 flex flex-1 flex-col items-center gap-3">
        {NAV_ITEMS.map((item, index) => {
          const isLast = index === NAV_ITEMS.length - 1;
          // Se calcula aquí porque el Slot del tooltip no admite className como función.
          const isActive = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
          return (
            <Tooltip key={item.to} delayDuration={100}>
              <TooltipTrigger asChild>
                <NavLink
                  to={item.to}
                  end={item.to === "/"}
                  aria-label={item.label}
                  className={cn(
                    "relative grid size-12 place-items-center rounded-2xl text-ink-muted transition-colors duration-200",
                    "hover:bg-ice hover:text-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep",
                    isActive && "text-deep",
                    isLast && "mt-auto",
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active"
                      className="absolute inset-0 rounded-2xl bg-frost/80"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                  <item.icon className="relative size-[22px]" strokeWidth={1.8} aria-hidden />
                </NavLink>
              </TooltipTrigger>
              <TooltipContent side="right">
                <p className="font-semibold">{item.label}</p>
                <p className="text-white/75">{item.description}</p>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </nav>
    </aside>
  );
}
