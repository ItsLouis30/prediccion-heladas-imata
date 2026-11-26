import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Database, MapPin, Menu, Cpu, Wifi, WifiOff } from "lucide-react";
import { NAV_ITEMS } from "@/app/navigation";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useHealth, useStation } from "@/hooks/use-api";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BrandMark } from "./Sidebar";

type Tone = "ok" | "warn" | "off" | "loading";

function StatusDot({ icon: Icon, label, tone, detail }: { icon: typeof Wifi; label: string; tone: Tone; detail: string }) {
  const toneText = { ok: "Disponible", warn: "No disponible", off: "Sin conexión", loading: "Comprobando" }[tone];
  return (
    <Tooltip delayDuration={100}>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className={cn(
            "inline-flex h-9 items-center gap-2 rounded-full px-3 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-deep",
            tone === "ok" && "bg-green-soft text-green-ink",
            tone === "warn" && "bg-amber-soft text-amber-ink",
            tone === "off" && "bg-coral-soft text-coral-ink",
            tone === "loading" && "bg-ice text-ink-muted",
          )}
        >
          <Icon className="size-4" aria-hidden />
          <span className="hidden xl:inline">{label}</span>
          <span className="sr-only">
            {label}: {toneText}
          </span>
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <p className="font-semibold">
          {label}: {toneText}
        </p>
        <p className="text-white/75">{detail}</p>
      </TooltipContent>
    </Tooltip>
  );
}

export function ServiceStatus() {
  const health = useHealth();
  const offline = health.isError;
  const loading = health.isPending;
  const data = health.data;
  const apiTone: Tone = loading ? "loading" : offline ? "off" : "ok";
  const modelTone: Tone = loading ? "loading" : offline ? "off" : data?.model_loaded ? "ok" : "warn";
  const csvTone: Tone = loading ? "loading" : offline ? "off" : data?.historical_data_available ? "ok" : "warn";
  return (
    <div className="flex items-center gap-1.5" aria-label="Estado del servicio">
      <StatusDot icon={offline ? WifiOff : Wifi} label="API" tone={apiTone} detail="Conexión con el backend FastAPI." />
      <StatusDot
        icon={Cpu}
        label={data?.model_version ? `Modelo v${data.model_version}` : "Modelo"}
        tone={modelTone}
        detail="Pipeline de regresión logística cargado en el servidor."
      />
      <StatusDot
        icon={Database}
        label="Datos históricos"
        tone={csvTone}
        detail="CSV SENAMHI en el servidor; necesario para fechas históricas y observaciones."
      />
    </div>
  );
}

function MobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="lg:hidden" aria-label="Abrir menú de navegación">
          <Menu className="size-5" aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent>
        <div className="flex items-center gap-3">
          <BrandMark />
          <div>
            <SheetTitle className="font-display text-lg font-semibold text-ink">Imata</SheetTitle>
            <SheetDescription className="text-xs text-ink-muted">Heladas explicadas con datos</SheetDescription>
          </div>
        </div>
        <nav aria-label="Navegación principal" className="mt-8 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium text-ink-soft transition-colors hover:bg-ice hover:text-deep",
                  isActive && "bg-frost/70 text-deep",
                )
              }
            >
              <item.icon className="size-5" aria-hidden />
              <span>
                {item.label}
                <span className="block text-xs font-normal text-ink-muted">{item.description}</span>
              </span>
            </NavLink>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}

export function Header() {
  const { station } = useStation();
  const location = useLocation();
  const current = NAV_ITEMS.find((item) => (item.to === "/" ? location.pathname === "/" : location.pathname.startsWith(item.to)));

  return (
    <header className="flex flex-wrap items-center gap-3">
      <MobileNav />
      <div className="order-last flex h-12 min-w-0 basis-full items-center gap-3 rounded-full bg-white px-4 shadow-[var(--shadow-card)] sm:order-none sm:max-w-md sm:flex-1 sm:basis-auto">
        <MapPin className="size-5 shrink-0 text-sky-strong" aria-hidden />
        <div className="min-w-0 text-sm leading-tight">
          <p className="truncate font-medium text-ink">
            Estación {station?.name ?? "Imata"} · {station ? `${station.region}, ${station.country}` : "Arequipa, Perú"}
          </p>
          <p className="truncate text-xs text-ink-muted">
            {station
              ? `${station.altitude_m.toLocaleString("es-PE")} m s. n. m. · registro ${formatDate(station.historical_start, "medium")} – ${formatDate(station.historical_end, "medium")}`
              : "Registro histórico SENAMHI"}
          </p>
        </div>
      </div>
      <span className="sr-only" aria-live="polite">
        {current ? `Sección actual: ${current.label}` : ""}
      </span>
      <div className="ml-auto flex items-center gap-2 rounded-full bg-white p-1.5 shadow-[var(--shadow-card)]">
        <ServiceStatus />
      </div>
    </header>
  );
}
