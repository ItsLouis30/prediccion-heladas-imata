/** Hooks de TanStack Query: un único lugar para claves, caché y reintentos. */
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { api, isApiError } from "@/services/api-client";
import type { FeaturesIn, HistoricalIn, ObservationsQuery, ScenarioIn } from "@/services/api-types";

export const STATION_ID = "IMATA";

export const queryKeys = {
  health: ["health"] as const,
  stations: ["stations"] as const,
  observations: (q: ObservationsQuery) => ["observations", q] as const,
  metrics: ["model", "metrics"] as const,
  comparison: ["model", "comparison"] as const,
  globalExplanation: (version: string | null | undefined) => ["explain", "global", version ?? "?"] as const,
};

const HOUR = 60 * 60 * 1000;

export function useHealth() {
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: ({ signal }) => api.health(signal),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });
}

export function useStations() {
  return useQuery({
    queryKey: queryKeys.stations,
    queryFn: ({ signal }) => api.stations(signal),
    staleTime: HOUR,
  });
}

export function useStation() {
  const query = useStations();
  return { ...query, station: query.data?.find((s) => s.id === STATION_ID) };
}

export function useObservations(query: ObservationsQuery | null) {
  return useQuery({
    queryKey: query ? queryKeys.observations(query) : ["observations", "idle"],
    queryFn: ({ signal }) => api.observations(query!, signal),
    enabled: query !== null,
    staleTime: HOUR,
    placeholderData: keepPreviousData,
    retry: (count, error) => isApiError(error) && error.kind !== "validation" && error.kind !== "unavailable" && count < 1,
  });
}

export function useMetrics() {
  return useQuery({ queryKey: queryKeys.metrics, queryFn: ({ signal }) => api.metrics(signal), staleTime: 24 * HOUR });
}

export function useComparison() {
  return useQuery({ queryKey: queryKeys.comparison, queryFn: ({ signal }) => api.comparison(signal), staleTime: 24 * HOUR });
}

export function useGlobalExplanation(enabled = true) {
  const health = useHealth();
  return useQuery({
    queryKey: queryKeys.globalExplanation(health.data?.model_version),
    queryFn: ({ signal }) => api.explainGlobal(signal),
    staleTime: 24 * HOUR,
    enabled,
  });
}

/* Mutaciones: se lanzan solo al confirmar un formulario o una fecha. */
export function usePredictFeatures() {
  return useMutation({ mutationFn: (body: FeaturesIn) => api.predictFeatures(body) });
}

export function useExplainFeatures() {
  return useMutation({ mutationFn: (body: FeaturesIn) => api.explainFeatures(body) });
}

export function usePredictHistorical() {
  return useMutation({ mutationFn: (body: HistoricalIn) => api.predictHistorical(body) });
}

export function useExplainHistorical() {
  return useMutation({ mutationFn: (body: HistoricalIn) => api.explainHistorical(body) });
}

export function useExplainScenarios() {
  return useMutation({ mutationFn: (body: ScenarioIn) => api.explainScenarios(body) });
}
