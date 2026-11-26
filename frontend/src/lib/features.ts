/**
 * Etiquetas amigables de las 12 características. Los nombres internos,
 * unidades y descripciones técnicas provienen de `models/logistica_imata_v1.json`
 * y `src/heladas_imata/explainability.py`; aquí solo se añade lenguaje cotidiano.
 */
import type { FeatureName } from "@/services/api-types";

export type FeatureGroup = "temperatura" | "humedad" | "precipitacion" | "temporal";

export interface FeatureMeta {
  name: FeatureName;
  label: string;
  short: string;
  unit: "°C" | "%" | "mm/día" | "adimensional";
  group: FeatureGroup;
  /** Descripción técnica tal como la publica el backend. */
  technical: string;
  /** Ayuda en lenguaje cotidiano. */
  help: string;
  min?: number;
  max?: number;
  step: string;
  placeholder: string;
}

export const FEATURES: Record<FeatureName, FeatureMeta> = {
  tmin_t: {
    name: "tmin_t", label: "Temperatura mínima del día", short: "Mínima del día", unit: "°C", group: "temperatura",
    technical: "Temperatura mínima observada en t",
    help: "La lectura horaria más baja registrada el día de emisión t.",
    step: "0.1", placeholder: "p. ej. −3,2",
  },
  tmax_t: {
    name: "tmax_t", label: "Temperatura máxima del día", short: "Máxima del día", unit: "°C", group: "temperatura",
    technical: "Temperatura máxima observada en t",
    help: "La lectura horaria más alta del día de emisión t.",
    step: "0.1", placeholder: "p. ej. 12,4",
  },
  tmean_t: {
    name: "tmean_t", label: "Temperatura promedio del día", short: "Promedio del día", unit: "°C", group: "temperatura",
    technical: "Temperatura media observada en t",
    help: "Promedio de las lecturas horarias de temperatura del día t.",
    step: "0.1", placeholder: "p. ej. 3,5",
  },
  tmin_lag1: {
    name: "tmin_lag1", label: "Temperatura mínima del día anterior", short: "Mínima de ayer", unit: "°C", group: "temperatura",
    technical: "Mínima de t−1",
    help: "La temperatura mínima registrada un día antes de t.",
    step: "0.1", placeholder: "p. ej. −2,0",
  },
  tmin_lag2: {
    name: "tmin_lag2", label: "Temperatura mínima de hace 2 días", short: "Mínima hace 2 días", unit: "°C", group: "temperatura",
    technical: "Mínima de t−2",
    help: "La temperatura mínima registrada dos días antes de t.",
    step: "0.1", placeholder: "p. ej. −1,0",
  },
  tmin_lag7: {
    name: "tmin_lag7", label: "Temperatura mínima de hace 7 días", short: "Mínima hace 7 días", unit: "°C", group: "temperatura",
    technical: "Mínima de t−7",
    help: "La temperatura mínima registrada una semana antes de t.",
    step: "0.1", placeholder: "p. ej. −4,5",
  },
  tmin_mean3: {
    name: "tmin_mean3", label: "Promedio de temperaturas mínimas recientes", short: "Mínimas recientes", unit: "°C", group: "temperatura",
    technical: "Media reciente de mínimas",
    help: "Promedio de las mínimas de t, t−1 y t−2 (las disponibles en esa ventana de 3 días).",
    step: "0.1", placeholder: "p. ej. −2,1",
  },
  rh_t: {
    name: "rh_t", label: "Humedad promedio del día", short: "Humedad del día", unit: "%", group: "humedad",
    technical: "Humedad media en t",
    help: "Humedad relativa promedio de las lecturas horarias del día t (0 a 100 %).",
    min: 0, max: 100, step: "0.1", placeholder: "p. ej. 55",
  },
  rh_lag1: {
    name: "rh_lag1", label: "Humedad del día anterior", short: "Humedad de ayer", unit: "%", group: "humedad",
    technical: "Humedad media de t−1",
    help: "Humedad relativa promedio del día anterior a t (0 a 100 %).",
    min: 0, max: 100, step: "0.1", placeholder: "p. ej. 60",
  },
  rain_t: {
    name: "rain_t", label: "Precipitación del día", short: "Lluvia del día", unit: "mm/día", group: "precipitacion",
    technical: "Precipitación acumulada en t",
    help: "Lluvia acumulada durante el día t. No puede ser negativa.",
    min: 0, step: "0.1", placeholder: "p. ej. 0",
  },
  day_sin: {
    name: "day_sin", label: "Componente estacional seno", short: "Estación (seno)", unit: "adimensional", group: "temporal",
    technical: "Componente seno del día del año",
    help: "Ubica el día dentro del ciclo anual junto con el coseno. Va de −1 a 1. Puedes calcularlo desde una fecha.",
    min: -1, max: 1, step: "0.0001", placeholder: "−1 a 1",
  },
  day_cos: {
    name: "day_cos", label: "Componente estacional coseno", short: "Estación (coseno)", unit: "adimensional", group: "temporal",
    technical: "Componente coseno del día del año",
    help: "Junto con el seno, indica la época del año sin saltos entre diciembre y enero. Va de −1 a 1.",
    min: -1, max: 1, step: "0.0001", placeholder: "−1 a 1",
  },
};

export const FEATURE_GROUPS: Array<{ id: FeatureGroup; title: string; description: string; fields: FeatureName[] }> = [
  {
    id: "temperatura",
    title: "Temperatura",
    description: "Lecturas del día de emisión y de días anteriores.",
    fields: ["tmin_t", "tmax_t", "tmean_t", "tmin_lag1", "tmin_lag2", "tmin_lag7", "tmin_mean3"],
  },
  { id: "humedad", title: "Humedad", description: "Humedad relativa promedio, en porcentaje.", fields: ["rh_t", "rh_lag1"] },
  { id: "precipitacion", title: "Precipitación", description: "Lluvia acumulada en el día.", fields: ["rain_t"] },
  { id: "temporal", title: "Época del año", description: "Codificación cíclica del día del año.", fields: ["day_sin", "day_cos"] },
];

export function featureLabel(name: string): string {
  return FEATURES[name as FeatureName]?.label ?? name;
}

export function featureShort(name: string): string {
  return FEATURES[name as FeatureName]?.short ?? name;
}

export function featureUnit(name: string): string {
  const unit = FEATURES[name as FeatureName]?.unit;
  return unit === "adimensional" ? "" : unit ?? "";
}

export const MODEL_NAMES: Record<string, string> = {
  logistica: "Regresión logística",
  arbol: "Árbol de decisión",
  random_forest: "Random Forest",
  persistencia: "Persistencia",
  mayoria: "Mayoría",
  climatologia_mensual: "Climatología mensual",
};

export const MODEL_KIND: Record<string, "modelo" | "baseline"> = {
  logistica: "modelo",
  arbol: "modelo",
  random_forest: "modelo",
  persistencia: "baseline",
  mayoria: "baseline",
  climatologia_mensual: "baseline",
};

export const MODEL_DESCRIPTIONS: Record<string, string> = {
  logistica: "Modelo seleccionado. Combina las 12 señales con pesos aprendidos.",
  arbol: "Reglas de decisión en forma de árbol (profundidad máxima 4).",
  random_forest: "Conjunto de 200 árboles de decisión.",
  persistencia: "Supone que mañana ocurre lo mismo que hoy.",
  mayoria: "Siempre predice la clase más frecuente del entrenamiento.",
  climatologia_mensual: "Usa la frecuencia histórica de heladas del mes.",
};

export function modelName(id: string): string {
  return MODEL_NAMES[id] ?? id;
}
