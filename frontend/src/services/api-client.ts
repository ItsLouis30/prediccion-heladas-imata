/**
 * Cliente HTTP tipado (Fetch API) para la API de Imata.
 * Centraliza URL base, timeouts y normalización de errores; los componentes
 * nunca llaman a `fetch` directamente.
 */
import type {
  ComparisonOut,
  ExplanationOut,
  FeaturesIn,
  GlobalExplanationOut,
  HealthOut,
  HistoricalIn,
  MetricsOut,
  ObservationsOut,
  ObservationsQuery,
  PredictionOut,
  ScenarioIn,
  ScenarioOut,
  StationOut,
  ValidationIssue,
  MultimodelOut, MultimodelOOFOut,
  RidgeFeaturesIn, RidgeGlobalOut, AssistantContext, AssistantIn, AssistantOut,
} from "./api-types";

export type ApiErrorKind =
  | "network" // backend inaccesible, CORS o conexión caída
  | "timeout"
  | "not_found" // 404
  | "validation" // 422
  | "unavailable" // 503: modelo, CSV o archivo de métricas ausente
  | "server" // otros 5xx
  | "http"; // otros 4xx

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  /** Mensaje del servidor (`detail`) tal como lo devolvió FastAPI. */
  readonly detail: string | null;
  /** Errores de campo de un 422 de Pydantic. */
  readonly issues: ValidationIssue[];

  constructor(kind: ApiErrorKind, message: string, options: { status?: number | null; detail?: string | null; issues?: ValidationIssue[] } = {}) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = options.status ?? null;
    this.detail = options.detail ?? null;
    this.issues = options.issues ?? [];
  }

  /** Verdadero si reintentar puede resolverlo (red, timeout, 5xx). */
  get retryable(): boolean {
    return this.kind === "network" || this.kind === "timeout" || this.kind === "server" || this.kind === "unavailable";
  }
}

const DEFAULT_TIMEOUT_MS = 20_000;
/** Las rutas que recorren el CSV histórico pueden tardar más. */
export const HISTORICAL_TIMEOUT_MS = 60_000;

export function getApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  const base = raw && raw.length > 0 ? raw : "http://127.0.0.1:8000";
  return base.replace(/\/+$/, "");
}

const STATUS_MESSAGES: Record<number, string> = {
  404: "No hay observaciones para la solicitud indicada.",
  422: "Los datos enviados no son válidos.",
  503: "Un recurso necesario del servidor no está disponible.",
};

function kindFromStatus(status: number): ApiErrorKind {
  if (status === 404) return "not_found";
  if (status === 422) return "validation";
  if (status === 503) return "unavailable";
  if (status >= 500) return "server";
  return "http";
}

async function parseError(response: Response): Promise<ApiError> {
  let detail: string | null = null;
  let issues: ValidationIssue[] = [];
  try {
    const body = (await response.json()) as { detail?: unknown };
    if (typeof body.detail === "string") detail = body.detail;
    else if (Array.isArray(body.detail)) {
      issues = body.detail as ValidationIssue[];
      detail = issues.map((issue) => issue.msg).join(" · ");
    }
  } catch {
    // Cuerpo no JSON (proxy, infraestructura): se usa el mensaje genérico.
  }
  const message = detail ?? STATUS_MESSAGES[response.status] ?? `Error HTTP ${response.status}`;
  return new ApiError(kindFromStatus(response.status), message, { status: response.status, detail, issues });
}

interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  query?: Record<string, string | number>;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = new URL(`${getApiBaseUrl()}/api/v1${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) url.searchParams.set(key, String(value));

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  options.signal?.addEventListener("abort", onAbort);

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch (error) {
    if (timedOut) throw new ApiError("timeout", "El servidor tardó demasiado en responder. Intenta nuevamente.");
    if (options.signal?.aborted) throw error; // cancelación solicitada por TanStack Query
    throw new ApiError("network", "No se pudo conectar con el servidor de Imata. Verifica que la API esté en ejecución.");
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onAbort);
  }

  if (!response.ok) throw await parseError(response);
  return (await response.json()) as T;
}

/** Las 11 rutas de la API, una función por ruta. */
export const api = {
  health: (signal?: AbortSignal) => request<HealthOut>("/health", { signal, timeoutMs: 8_000 }),
  stations: (signal?: AbortSignal) => request<StationOut[]>("/stations", { signal }),
  observations: (query: ObservationsQuery, signal?: AbortSignal) =>
    request<ObservationsOut>("/observations", {
      query: { ...query },
      signal,
      timeoutMs: HISTORICAL_TIMEOUT_MS,
    }),
  predictFeatures: (body: FeaturesIn) => request<PredictionOut>("/predict/features", { method: "POST", body }),
  predictHistorical: (body: HistoricalIn) =>
    request<PredictionOut>("/predict/historical", { method: "POST", body, timeoutMs: HISTORICAL_TIMEOUT_MS }),
  metrics: (signal?: AbortSignal) => request<MetricsOut>("/model/metrics", { signal }),
  comparison: (signal?: AbortSignal) => request<ComparisonOut>("/model/comparison", { signal }),
  explainFeatures: (body: FeaturesIn) => request<ExplanationOut>("/explain/features", { method: "POST", body }),
  explainGlobal: (signal?: AbortSignal) => request<GlobalExplanationOut>("/explain/global", { signal }),
  explainHistorical: (body: HistoricalIn) =>
    request<ExplanationOut>("/explain/historical", { method: "POST", body, timeoutMs: HISTORICAL_TIMEOUT_MS }),
  explainScenarios: (body: ScenarioIn) => request<ScenarioOut>("/explain/scenarios", { method: "POST", body }),
  multimodelHistorical: (body: HistoricalIn) => requestExperimental<MultimodelOut>("/multimodel/historical", { method: "POST", body, timeoutMs: HISTORICAL_TIMEOUT_MS }),
  multimodelFeatures: (body: RidgeFeaturesIn) => requestExperimental<MultimodelOut>("/multimodel/features", { method: "POST", body }),
  ridgeGlobal: (signal?: AbortSignal) => requestExperimental<RidgeGlobalOut>("/ridge/global", { signal }),
  multimodelOOF: (offset = 0, limit = 50, signal?: AbortSignal) => requestExperimental<MultimodelOOFOut>("/multimodel/oof", { query: { offset, limit }, signal }),
  assistant: (context: AssistantContext, body: AssistantIn) => requestExperimental<AssistantOut>("/assistant", { method: "POST", body: { ...context, ...body }, timeoutMs: 15_000 }),
};

async function requestExperimental<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = new URL(`${getApiBaseUrl()}/api/v2${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) url.searchParams.set(key, String(value));
  const controller = new AbortController(); let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const onAbort = () => controller.abort(); options.signal?.addEventListener("abort", onAbort);
  try {
    const response = await fetch(url, { method: options.method ?? "GET", headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined, body: options.body !== undefined ? JSON.stringify(options.body) : undefined, signal: controller.signal });
    if (!response.ok) throw await parseError(response);
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (timedOut) throw new ApiError("timeout", "La consulta tardó demasiado en responder.");
    if (options.signal?.aborted) throw error;
    throw new ApiError("network", "No se pudo conectar con el módulo experimental.");
  } finally { clearTimeout(timer); options.signal?.removeEventListener("abort", onAbort); }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
