import { describe, expect, it } from "vitest";
import { FEATURE_NAMES } from "@/services/api-types";
import {
  DOCUMENTED_EXAMPLE,
  coherenceHints,
  emptyFeatureValues,
  featureFormSchema,
  fromFeaturesIn,
  parseFeatureText,
  serverFieldErrors,
  toFeaturesIn,
} from "./feature-schema";
import { dayOfYear, seasonalComponents } from "./seasonal";

describe("parseFeatureText", () => {
  it("convierte vacío en null y acepta coma decimal y signo menos tipográfico", () => {
    expect(parseFeatureText("")).toBeNull();
    expect(parseFeatureText("   ")).toBeNull();
    expect(parseFeatureText("-3,5")).toBe(-3.5);
    expect(parseFeatureText("−2.25")).toBe(-2.25);
    expect(parseFeatureText("12")).toBe(12);
  });

  it("marca texto no numérico como NaN", () => {
    expect(parseFeatureText("abc")).toBeNaN();
    expect(parseFeatureText("1.2.3")).toBeNaN();
    expect(parseFeatureText("Infinity")).toBeNaN();
  });
});

describe("featureFormSchema (alineado con FeaturesIn)", () => {
  const valid = { ...fromFeaturesIn(DOCUMENTED_EXAMPLE) };

  it("acepta el ejemplo documentado y campos vacíos", () => {
    expect(featureFormSchema.safeParse(valid).success).toBe(true);
    expect(featureFormSchema.safeParse(emptyFeatureValues()).success).toBe(true);
  });

  it.each([
    ["rh_t", "120", "humedad"],
    ["rh_lag1", "-1", "humedad"],
    ["rain_t", "-0.1", "precipitación"],
    ["day_sin", "1.5", "−1 y 1"],
    ["day_cos", "-2", "−1 y 1"],
    ["tmin_t", "frío", "número"],
  ])("rechaza %s = %s", (field, value, fragment) => {
    const result = featureFormSchema.safeParse({ ...valid, [field]: value });
    expect(result.success).toBe(false);
    const issue = result.error!.issues.find((i) => i.path[0] === field);
    expect(issue?.message.toLowerCase()).toContain(fragment.toLowerCase());
  });
});

describe("toFeaturesIn", () => {
  it("envía siempre las 12 claves y usa null para datos ausentes", () => {
    const body = toFeaturesIn({ ...emptyFeatureValues(), tmin_t: "-4", rh_t: "55,5" });
    expect(Object.keys(body).sort()).toEqual([...FEATURE_NAMES].sort());
    expect(body.tmin_t).toBe(-4);
    expect(body.rh_t).toBe(55.5);
    expect(body.tmin_lag7).toBeNull();
    expect(Object.values(body).filter((v) => v === null)).toHaveLength(10);
  });

  it("es inverso de fromFeaturesIn", () => {
    expect(toFeaturesIn(fromFeaturesIn(DOCUMENTED_EXAMPLE))).toEqual(DOCUMENTED_EXAMPLE);
  });
});

describe("coherenceHints", () => {
  it("detecta temperaturas desordenadas y seno/coseno incoherentes como la API", () => {
    const hints = coherenceHints({ ...DOCUMENTED_EXAMPLE, tmin_t: 5, tmean_t: 1, tmax_t: 8, day_sin: 0, day_cos: 0 });
    expect(hints).toHaveLength(2);
  });

  it("no avisa con valores coherentes", () => {
    const { day_sin, day_cos } = seasonalComponents("2022-06-21");
    expect(coherenceHints({ ...DOCUMENTED_EXAMPLE, day_sin, day_cos })).toEqual([]);
  });
});

describe("serverFieldErrors", () => {
  const issues = [
    { loc: ["body", "rh_t"], msg: "Value error, Humedad fuera de 0–100 %" },
    { loc: ["body", "modified", "rain_t"], msg: "Value error, Precipitación negativa" },
  ];
  it("asocia cada error 422 a su campo", () => {
    expect(serverFieldErrors(issues)).toEqual({ rh_t: "Humedad fuera de 0–100 %", rain_t: "Precipitación negativa" });
    expect(serverFieldErrors(issues, "modified")).toEqual({ rain_t: "Precipitación negativa" });
  });
});

describe("transformación estacional oficial", () => {
  it("usa el día del año 1–366 y período 365,25", () => {
    expect(dayOfYear("2022-01-01")).toBe(1);
    expect(dayOfYear("2022-12-31")).toBe(365);
    expect(dayOfYear("2024-12-31")).toBe(366);
    const s = seasonalComponents("2022-12-30");
    expect(s.doy).toBe(364);
    expect(s.day_sin).toBeCloseTo(Math.sin((2 * Math.PI * 364) / 365.25), 12);
    expect(s.day_cos).toBeCloseTo(Math.cos((2 * Math.PI * 364) / 365.25), 12);
  });
});
