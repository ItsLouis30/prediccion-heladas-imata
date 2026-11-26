import { Suspense, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingState } from "@/components/common/LoadingState";
import { useHealth } from "@/hooks/use-api";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

function ConnectionBanner() {
  const health = useHealth();
  if (!health.isError) return null;
  return (
    <ErrorState
      className="mt-4"
      error={health.error}
      title="La API de Imata no responde"
      onRetry={() => void health.refetch()}
    />
  );
}

/** Contenedor general: lienzo gris claro, barra lateral y panel principal redondeado. */
export function AppShell() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1600px] gap-4 p-2 sm:p-4">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-full bg-deep px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Saltar al contenido
      </a>
      <Sidebar />
      <div className="min-w-0 flex-1 rounded-[var(--radius-shell)] bg-[#f1f5fa] p-3 shadow-[var(--shadow-shell)] sm:p-5 lg:p-7">
        <Header />
        <ConnectionBanner />
        <main id="contenido" tabIndex={-1} className="mt-6 focus:outline-none">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
          >
            <Suspense fallback={<LoadingState rows={6} className="card-surface p-6" />}>
              <Outlet />
            </Suspense>
          </motion.div>
        </main>
        <footer className="mt-10 flex flex-col gap-1 border-t border-line pt-5 text-xs text-ink-muted sm:flex-row sm:justify-between">
          <p>Datos: SENAMHI, estación IMATA (ODC-By). Inferencia retrospectiva con fines académicos.</p>
          <p>No es una alerta meteorológica oficial ni un pronóstico en tiempo real.</p>
        </footer>
      </div>
    </div>
  );
}
