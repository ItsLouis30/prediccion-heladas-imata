/**
 * Información académica documentada en el repositorio que la API no expone.
 * Cada bloque indica su archivo de origen. No son resultados calculados por
 * el navegador ni sustituyen a `/model/metrics` (test final), que se consulta en vivo.
 */

export interface SourceRef {
  label: string;
  href?: string;
  /** Archivo del repositorio que respalda el dato. */
  file?: string;
}

/** Contexto público sobre heladas en Imata (README, sección «Importancia del problema»). */
export const CONTEXT_FACTS: Array<{ value: string; label: string; period: string; source: SourceRef }> = [
  {
    value: "22 días",
    label: "con heladas registradas en la estación Imata",
    period: "Abril de 2025",
    source: {
      label: "INEI con datos de monitoreo SENAMHI",
      href: "https://www.gob.pe/institucion/inei/noticias/1175737-tacna-puno-y-arequipa-registraron-mas-dias-con-heladas-en-abril-de-2025",
    },
  },
  {
    value: "28 días",
    label: "con heladas registradas en la estación Imata",
    period: "Septiembre de 2025",
    source: {
      label: "INEI, Informe técnico Estadísticas Ambientales (oct. 2025), cuadro 35",
      href: "https://www.inei.gob.pe/media/MenuRecursivo/boletines/informe-tecnico_estadisticas-ambientales_oct2025.pdf",
    },
  },
  {
    value: "−13,4 °C",
    label: "temperatura mínima mensual en Imata",
    period: "Septiembre de 2025",
    source: {
      label: "INEI, Informe técnico Estadísticas Ambientales (oct. 2025), cuadro 35",
      href: "https://www.inei.gob.pe/media/MenuRecursivo/boletines/informe-tecnico_estadisticas-ambientales_oct2025.pdf",
    },
  },
];

/** Composición del test final (docs/04_evaluacion_final.md). */
export const TEST_COMPOSITION = {
  candidates: 547,
  eligible: 545,
  excluded: 2,
  frost: 380,
  noFrost: 165,
  trainPrevalence: "81,8 %",
  trainPairs: 2715,
  source: { label: "Evaluación final", file: "docs/04_evaluacion_final.md" } satisfies SourceRef,
};

/** Validación cronológica pretest (reports/metrics/validacion_por_fold.csv). */
export interface FoldRow {
  fold: number;
  modelo: string;
  n_train: number;
  n_valid: number;
  balanced_accuracy: number;
  brier: number;
}

export const VALIDATION_FOLDS: FoldRow[] = [
  { fold: 2019, modelo: "persistencia", n_train: 1304, n_valid: 331, balanced_accuracy: 0.7705490941623798, brier: 0.14803625377643503 },
  { fold: 2019, modelo: "mayoria", n_train: 1304, n_valid: 331, balanced_accuracy: 0.5, brier: 0.1651366915552152 },
  { fold: 2019, modelo: "climatologia_mensual", n_train: 1304, n_valid: 331, balanced_accuracy: 0.7155278461194363, brier: 0.10833150296845002 },
  { fold: 2019, modelo: "logistica", n_train: 1304, n_valid: 331, balanced_accuracy: 0.8348244240662044, brier: 0.08476346549759067 },
  { fold: 2019, modelo: "arbol", n_train: 1304, n_valid: 331, balanced_accuracy: 0.7501397897562067, brier: 0.10092010139902437 },
  { fold: 2019, modelo: "random_forest", n_train: 1304, n_valid: 331, balanced_accuracy: 0.7874077387609036, brier: 0.09086388484111639 },
  { fold: 2020, modelo: "persistencia", n_train: 1635, n_valid: 360, balanced_accuracy: 0.8032167713461211, brier: 0.14166666666666666 },
  { fold: 2020, modelo: "mayoria", n_train: 1635, n_valid: 360, balanced_accuracy: 0.5, brier: 0.18647859794817126 },
  { fold: 2020, modelo: "climatologia_mensual", n_train: 1635, n_valid: 360, balanced_accuracy: 0.7397300967577661, brier: 0.10941275534125189 },
  { fold: 2020, modelo: "logistica", n_train: 1635, n_valid: 360, balanced_accuracy: 0.849728399253098, brier: 0.07921908254816643 },
  { fold: 2020, modelo: "arbol", n_train: 1635, n_valid: 360, balanced_accuracy: 0.8108555423527415, brier: 0.09212657747485975 },
  { fold: 2020, modelo: "random_forest", n_train: 1635, n_valid: 360, balanced_accuracy: 0.8279579018842302, brier: 0.08115825432929098 },
  { fold: 2021, modelo: "persistencia", n_train: 1995, n_valid: 356, balanced_accuracy: 0.7609874502917936, brier: 0.14606741573033707 },
  { fold: 2021, modelo: "mayoria", n_train: 1995, n_valid: 356, balanced_accuracy: 0.5, brier: 0.15280966983367572 },
  { fold: 2021, modelo: "climatologia_mensual", n_train: 1995, n_valid: 356, balanced_accuracy: 0.6398543614109384, brier: 0.10974981508382933 },
  { fold: 2021, modelo: "logistica", n_train: 1995, n_valid: 356, balanced_accuracy: 0.8534576253679699, brier: 0.07069870796879968 },
  { fold: 2021, modelo: "arbol", n_train: 1995, n_valid: 356, balanced_accuracy: 0.8597324794711563, brier: 0.07800995647342512 },
  { fold: 2021, modelo: "random_forest", n_train: 1995, n_valid: 356, balanced_accuracy: 0.8138718173836699, brier: 0.07641254481263254 },
  { fold: 2022, modelo: "persistencia", n_train: 2351, n_valid: 364, balanced_accuracy: 0.8176448874123292, brier: 0.1043956043956044 },
  { fold: 2022, modelo: "mayoria", n_train: 2351, n_valid: 364, balanced_accuracy: 0.5, brier: 0.14323525039722082 },
  { fold: 2022, modelo: "climatologia_mensual", n_train: 2351, n_valid: 364, balanced_accuracy: 0.7379106681432264, brier: 0.08931084702179512 },
  { fold: 2022, modelo: "logistica", n_train: 2351, n_valid: 364, balanced_accuracy: 0.8527131782945736, brier: 0.061337990776409966 },
  { fold: 2022, modelo: "arbol", n_train: 2351, n_valid: 364, balanced_accuracy: 0.7934662236987818, brier: 0.07321160362683649 },
  { fold: 2022, modelo: "random_forest", n_train: 2351, n_valid: 364, balanced_accuracy: 0.813030638612034, brier: 0.06304415399033303 },
];

export const VALIDATION_MEANS: Record<string, { balanced_accuracy: number; brier: number }> = {
  logistica: { balanced_accuracy: 0.847681, brier: 0.074005 },
  random_forest: { balanced_accuracy: 0.810567, brier: 0.07787 },
  arbol: { balanced_accuracy: 0.803549, brier: 0.086067 },
  persistencia: { balanced_accuracy: 0.7881, brier: 0.135041 },
  climatologia_mensual: { balanced_accuracy: 0.708256, brier: 0.104201 },
  mayoria: { balanced_accuracy: 0.5, brier: 0.161915 },
};

export const VALIDATION_SOURCE: SourceRef = {
  label: "Validación cronológica pretest (4 folds)",
  file: "reports/metrics/validacion_por_fold.csv · validacion_resumen.json",
};

/** Fase 8: optimización experimental (docs/11_optimizacion_hiperparametros.md). */
export const TUNING_EXPERIMENT = {
  configurations: 20,
  originalMeanBA: 0.847681,
  tunedMeanBA: 0.847748,
  delta: 0.000067,
  materialThreshold: 0.01,
  verdict: "Optimización sin mejora material: se conserva el modelo oficial.",
  source: { label: "Optimización de hiperparámetros (fase 8)", file: "docs/11_optimizacion_hiperparametros.md" } satisfies SourceRef,
};

/** Análisis secundarios del test (docs/04_evaluacion_final.md). */
export const TEST_SECONDARY = [
  {
    title: "Temporada octubre–abril",
    text: "168 heladas y 163 no heladas. La logística obtuvo balanced accuracy 0,813650 frente a 0,770340 de persistencia.",
  },
  {
    title: "Temporada mayo–septiembre",
    text: "212 heladas y solo 2 no heladas: la balanced accuracy estacional (0,5) es inestable y no permite juzgar la discriminación.",
  },
  {
    title: "Errores cerca del umbral",
    text: "Los 42 falsos negativos tuvieron mínimas entre −3 y 0 °C (mediana −0,6 °C); 14 de los 22 falsos positivos tuvieron mínimas positivas ≤ 1 °C.",
  },
];

export const SENAMHI_SOURCE: SourceRef = {
  label: "SENAMHI · Variables meteorológicas horarias GBON/RBON (ODC-By)",
  href: "https://www.datosabiertos.gob.pe/dataset/variables-meteorologicas-de-las-estaciones-autom%C3%A1ticas-de-intercambio-internacional-servicio",
};
