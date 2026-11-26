import { describe, expect, it } from "vitest";
import { addDays, formatProbability, formatSigned } from "./format";

describe("formatProbability", () => {
  it("no muestra certeza absoluta por redondeo", () => {
    expect(formatProbability(0.9997)).toMatch(/^> 99[.,]9 %$/);
    expect(formatProbability(0.0002)).toMatch(/^< 0[.,]1 %$/);
  });

  it("formatea valores intermedios y los extremos exactos", () => {
    expect(formatProbability(0.533)).toMatch(/^53[.,]3 %$/);
    expect(formatProbability(1)).toMatch(/^100[.,]0 %$/);
    expect(formatProbability(0)).toMatch(/^0[.,]0 %$/);
  });
});

describe("utilidades de formato", () => {
  it("usa signo tipográfico y fechas civiles", () => {
    expect(formatSigned(-0.3)).toBe("−0.30");
    expect(formatSigned(0.3)).toBe("+0.30");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2023-01-01", -1)).toBe("2022-12-31");
  });
});
