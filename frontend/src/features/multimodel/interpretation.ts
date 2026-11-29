import type { MultimodelOut } from "@/services/api-types";
import { FEATURES } from "@/lib/features";
import { formatNumber, formatProbability } from "@/lib/format";

const EXTRA_NAMES: Record<string, string> = {
  tmin_delta1: "Cambio de mínima respecto a ayer", tmin_delta2: "Cambio de mínima de dos días",
  tmin_std3: "Variación de mínima en tres días", temp_range_t: "Rango térmico del día",
  rh_std3: "Variación de humedad en tres días", rain_sum3: "Lluvia acumulada en tres días",
  rain_sum7: "Lluvia acumulada en siete días", hourly_temp_std_t: "Variación horaria de temperatura",
  hourly_rh_std_t: "Variación horaria de humedad",
};

function label(name: string): string {
  return name in FEATURES ? FEATURES[name as keyof typeof FEATURES].short : EXTRA_NAMES[name] ?? name;
}

/** Texto determinista: solo transforma campos recibidos de la API. */
export function interpretMultimodel(result: MultimodelOut) {
  const probability = formatProbability(result.logistic.frost_probability);
  const classifiedFrost = result.logistic.frost_class === 1;
  const classified = classifiedFrost ? "helada" : "sin helada";
  const estimated = formatNumber(result.ridge.prediction_c);
  const interval = `${formatNumber(result.ridge.lower_c)} a ${formatNumber(result.ridge.upper_c)} °C`;
  const disagree = result.agreement.startsWith("logistica_");
  const headline = `La regresión logística estima ${probability} de helada y clasifica el día como ${classified}. Ridge estima una mínima de ${estimated} °C.`;
  const agreement = disagree
    ? "Las dos salidas discrepan al aplicar sus respectivos umbrales. Responden a objetivos diferentes; ninguna se corrige con la otra."
    : "Las dos salidas coinciden al aplicar sus respectivos umbrales. Esa coincidencia no garantiza que la observación sea igual.";
  const logistic = [...result.logistic.features]
    .filter((feature) => Number.isFinite(feature.contribution_log_odds))
    .sort((a, b) => Math.abs(b.contribution_log_odds) - Math.abs(a.contribution_log_odds))[0];
  const ridge = [...result.ridge.features]
    .filter((feature) => Number.isFinite(feature.contribution_c))
    .sort((a, b) => Math.abs(b.contribution_c) - Math.abs(a.contribution_c))[0];
  const logisticName = logistic ? label(logistic.name) : null;
  const xaiLogistic = logistic && logisticName
    ? `En el cálculo logístico, «${logisticName}» tuvo el aporte individual de mayor magnitud (${formatNumber(logistic.contribution_log_odds)} log-odds, ${logistic.contribution_log_odds >= 0 ? "hacia helada" : "hacia no helada"}).`
    : null;
  const xaiRidge = ridge
    ? `En Ridge, «${label(ridge.name)}» tuvo el aporte individual de mayor magnitud (${formatNumber(ridge.contribution_c)} °C respecto al intercepto).`
    : null;
  const observed = result.observed_target_min_c;
  const comparison = observed === null
    ? "No hay una mínima observada elegible para comparar en esta fecha."
    : `La mínima horaria observada fue ${formatNumber(observed)} °C. El error de Ridge fue ${formatNumber(Math.abs(result.ridge.prediction_c - observed))} °C; la observación ${observed >= result.ridge.lower_c && observed <= result.ridge.upper_c ? "quedó dentro" : "quedó fuera"} del intervalo mostrado.`;
  return { headline, agreement, interval, xaiLogistic, xaiRidge, comparison, disagree };
}
