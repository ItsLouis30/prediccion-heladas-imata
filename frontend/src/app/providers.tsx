import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { isApiError } from "@/services/api-client";
import { ExplanationProvider } from "./explanation-context";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        // No se reintentan errores de validación, 404 ni 503: son respuestas definitivas.
        retry: (failureCount, error) => isApiError(error) && (error.kind === "network" || error.kind === "timeout" || error.kind === "server") && failureCount < 2,
      },
      mutations: { retry: false },
    },
  });
}

export function AppProviders({ children, client }: { children: ReactNode; client?: QueryClient }) {
  const [queryClient] = useState(() => client ?? createQueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={200}>
          <ExplanationProvider>{children}</ExplanationProvider>
        </TooltipProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
