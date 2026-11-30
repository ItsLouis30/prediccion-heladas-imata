import { describe, expect, it } from "vitest";
import runs from "./demo-runs.json";

describe("corridas experimentales documentadas", () => {
  it("conserva cuatro casos pretest únicos y ordenados", () => {
    expect(runs.cases).toHaveLength(4);
    expect(runs.cases.map((item) => item.number)).toEqual([1, 2, 3, 4]);
    expect(new Set(runs.cases.map((item) => item.emission_date)).size).toBe(4);
    expect(runs.cases.every((item) => item.target_date < "2023-01-01")).toBe(true);
  });

  it("presenta en la corrida 3 un caso cercano al umbral correctamente resuelto", () => {
    const item = runs.cases[2];
    expect(item.name).toBe("Temperatura ligeramente superior a 0 °C");
    expect(item.emission_date).toBe("2022-01-24");
    expect(item.observed_min_c).toBe(0.9);
    expect(item.classification_frost).toBe(0);
    expect(item.regression_frost).toBe(0);
    expect(item.p_logistica).toBeLessThan(0.5);
    expect(item.ridge_pred_c).toBeGreaterThan(0);
    expect(Math.abs(item.ridge_pred_c - item.observed_min_c)).toBeLessThan(0.02);
  });
});
