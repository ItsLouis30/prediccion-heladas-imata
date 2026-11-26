import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, request } from "./api-client";

function mockFetch(impl: (url: string, init?: RequestInit) => Promise<Response>) {
  const fn = vi.fn(impl);
  vi.stubGlobal("fetch", fn);
  return fn;
}

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("cliente HTTP", () => {
  it("construye la URL /api/v1 con parámetros de consulta", async () => {
    const fetchFn = mockFetch(() => json(200, { items: [] }));
    await api.observations({ station: "IMATA", start_date: "2022-01-01", end_date: "2022-01-15", resolution: "daily", offset: 0, limit: 200 });
    const url = new URL(fetchFn.mock.calls[0][0] as unknown as string);
    expect(url.pathname).toBe("/api/v1/observations");
    expect(url.searchParams.get("station")).toBe("IMATA");
    expect(url.searchParams.get("limit")).toBe("200");
  });

  it("envía JSON en POST", async () => {
    const fetchFn = mockFetch(() => json(200, { frost_probability: 0.5 }));
    await api.predictHistorical({ station: "IMATA", emission_date: "2022-12-30" });
    const init = fetchFn.mock.calls[0][1]!;
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ station: "IMATA", emission_date: "2022-12-30" });
  });

  it.each([
    [404, { detail: "No hay observaciones para esa fecha" }, "not_found"],
    [503, { detail: "CSV histórico SENAMHI no disponible" }, "unavailable"],
    [500, {}, "server"],
  ])("normaliza HTTP %s", async (status, body, kind) => {
    mockFetch(() => json(status, body));
    const error = (await request("/x").catch((e) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.kind).toBe(kind);
    expect(error.status).toBe(status);
    if ("detail" in body) expect(error.message).toBe(body.detail);
  });

  it("conserva los errores de campo de un 422 de Pydantic", async () => {
    mockFetch(() => json(422, { detail: [{ loc: ["body", "rh_t"], msg: "Value error, Humedad fuera de 0–100 %", type: "value_error" }] }));
    const error = (await request("/predict/features", { method: "POST", body: {} }).catch((e) => e)) as ApiError;
    expect(error.kind).toBe("validation");
    expect(error.issues[0].loc).toEqual(["body", "rh_t"]);
    expect(error.retryable).toBe(false);
  });

  it("distingue error de red", async () => {
    mockFetch(() => Promise.reject(new TypeError("Failed to fetch")));
    const error = (await request("/health").catch((e) => e)) as ApiError;
    expect(error.kind).toBe("network");
    expect(error.retryable).toBe(true);
  });

  it("aplica timeout", async () => {
    mockFetch((_url, init) => new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")))));
    const error = (await request("/health", { timeoutMs: 20 }).catch((e) => e)) as ApiError;
    expect(error.kind).toBe("timeout");
  });
});
