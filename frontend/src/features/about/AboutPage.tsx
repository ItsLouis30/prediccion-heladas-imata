import { ArrowRight, BookOpen, Boxes, Database, ExternalLink, Layers, Monitor, Server, ShieldCheck, TriangleAlert } from "lucide-react";
import { Notice } from "@/components/common/Notice";
import { PageHeader } from "@/components/common/PageHeader";
import { Reveal } from "@/components/common/Reveal";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useHealth, useStation } from "@/hooks/use-api";
import { FEATURE_GROUPS, FEATURES } from "@/lib/features";
import { SENAMHI_SOURCE } from "@/lib/documented";
import { capitalize, formatDate } from "@/lib/format";
import { getApiBaseUrl } from "@/services/api-client";
import { V2HomePanel } from "@/features/multimodel/V2SciencePanels";

const LIFECYCLE = [
  ["Definición del problema", "Clasificación binaria de la mínima horaria observada en t+1; horizonte, entradas y métricas fijados antes del test."],
  ["Recolección", "Fuente oficial SENAMHI GBON/RBON, estación IMATA; CSV con manifiesto y hashes de integridad."],
  ["Preparación", "Agregación horaria a día civil, rezagos, elegibilidad ≥ 20 horas válidas; imputación y escalado aprendidos solo con entrenamiento."],
  ["División", "Separación cronológica por fecha objetivo: validaciones 2019–2022 y test 2023 – jun. 2024. Sin partición aleatoria."],
  ["Selección de modelos", "Regresión logística, árbol y Random Forest frente a persistencia, mayoría y climatología mensual."],
  ["Entrenamiento", "Pipelines dentro de cada fold, semilla 42; modelo definitivo con 2 715 pares de 2015–2022."],
  ["Evaluación", "Balanced accuracy principal, recall, especificidad, F1, matriz de confusión y Brier. Test abierto una sola vez."],
  ["Optimización", "20 configuraciones de logística con validación anidada pretest; sin mejora material, se conservó el modelo oficial."],
  ["Implementación", "Pipeline exportado con metadatos y verificación SHA-256, API FastAPI con explicabilidad y esta interfaz web."],
  ["Mantenimiento", "Hashes, pruebas y scripts de reproducción. El monitoreo con datos nuevos requiere una fuente reciente compatible."],
];

export default function AboutPage() {
  const { station } = useStation();
  const health = useHealth();
  return (
    <>
      <PageHeader
        eyebrow="Información"
        title="Acerca del proyecto"
        description="Metodología, fuentes, arquitectura y límites de interpretación del sistema de predicción de heladas de Imata."
      />
      <V2HomePanel />

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <Reveal>
          <Card className="p-2 sm:p-4">
            <Accordion type="multiple" defaultValue={["proyecto"]} className="px-3">
              <AccordionItem value="proyecto">
                <AccordionTrigger>Descripción y objetivo</AccordionTrigger>
                <AccordionContent className="space-y-3">
                  <p>
                    Proyecto académico de Machine Learning supervisado tradicional que estima la probabilidad de una <strong className="text-ink">helada meteorológica</strong> en
                    la siguiente fecha de observación de la estación Imata (Arequipa, Perú), a partir de características meteorológicas observadas hasta la
                    fecha de entrada.
                  </p>
                  <p>
                    <strong className="text-ink">Pregunta:</strong> dadas las observaciones horarias SENAMHI hasta la fecha t, ¿se observará una temperatura
                    horaria ≤ 0 °C en t + 1? La etiqueta vale 1 si el mínimo de las lecturas horarias de t + 1 es ≤ 0 °C. Se exigen fechas consecutivas
                    con al menos 20 temperaturas válidas en ambos días.
                  </p>
                  <p>
                    La salida es una probabilidad y una clase con umbral 0,5. El estudio aporta evidencia para comprender las condiciones de frío en la
                    sierra peruana, en relación con el ODS 13.
                  </p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="imata">
                <AccordionTrigger>Contexto de Imata y fuente de datos</AccordionTrigger>
                <AccordionContent className="space-y-3">
                  <p>
                    {station
                      ? `La estación ${station.name} se ubica en ${station.region}, ${station.country}, a ${station.altitude_m.toLocaleString("es-PE")} m s. n. m. (${Math.abs(station.latitude).toFixed(4)}° S, ${Math.abs(station.longitude).toFixed(4)}° O).`
                      : "La estación Imata se ubica en Arequipa, Perú, a 4 475 m s. n. m."}
                  </p>
                  <p>
                    Fuente:{" "}
                    <a className="inline-flex items-center gap-0.5 text-deep underline-offset-2 hover:underline" href={SENAMHI_SOURCE.href} target="_blank" rel="noreferrer">
                      {SENAMHI_SOURCE.label} <ExternalLink className="size-3" aria-hidden />
                    </a>
                    . Variables horarias de temperatura, humedad relativa y precipitación. El CSV auditado (50,47 MB) se descarga con un script que verifica
                    tamaño, MD5 y SHA-256; permanece fuera del repositorio y solo lo lee el servidor.
                  </p>
                  <p>
                    Periodo cubierto: {station ? `${formatDate(station.historical_start, "medium")} – ${formatDate(station.historical_end, "medium")}` : "2015-01-01 – 2024-06-30"}.
                  </p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="modelo">
                <AccordionTrigger>Algoritmo y las 12 características</AccordionTrigger>
                <AccordionContent className="space-y-4">
                  <p>
                    Pipeline de scikit-learn: imputación por mediana (<code>SimpleImputer</code>), estandarización (<code>StandardScaler</code>) y{" "}
                    <strong className="text-ink">regresión logística</strong>. Se eligió por validación cronológica antes de abrir el test. No se usaron SMOTE,
                    Deep Learning ni redes neuronales.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {FEATURE_GROUPS.map((g) => (
                      <div key={g.id} className="rounded-2xl bg-snow p-3">
                        <p className="font-semibold text-ink">{g.title}</p>
                        <ul className="mt-1 space-y-1 text-xs">
                          {g.fields.map((f) => (
                            <li key={f}>
                              <code className="text-deep">{f}</code> · {FEATURES[f].label}
                              {FEATURES[f].unit !== "adimensional" && ` (${FEATURES[f].unit})`}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="ciclo">
                <AccordionTrigger>Ciclo de vida de Machine Learning</AccordionTrigger>
                <AccordionContent>
                  <ol className="grid gap-2 sm:grid-cols-2">
                    {LIFECYCLE.map(([title, text], i) => (
                      <li key={title} className="flex gap-3 rounded-2xl bg-snow p-3">
                        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-deep text-xs font-semibold text-white">{i + 1}</span>
                        <span>
                          <span className="block font-semibold text-ink">{title}</span>
                          <span className="text-xs">{text}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="arquitectura">
                <AccordionTrigger>Arquitectura del sistema</AccordionTrigger>
                <AccordionContent className="space-y-4">
                  <div className="flex flex-col items-stretch gap-2 md:flex-row md:items-center">
                    {[
                      { icon: Monitor, title: "React + TypeScript", text: "Interfaz web (esta aplicación)" },
                      { icon: Server, title: "FastAPI /api/v1", text: "11 rutas, contratos Pydantic" },
                      { icon: Boxes, title: "Pipeline ML", text: "Modelo .joblib con SHA-256" },
                      { icon: Database, title: "CSV SENAMHI", text: "Solo en el servidor" },
                    ].map((n, i, arr) => (
                      <div key={n.title} className="flex flex-1 items-center gap-2">
                        <div className="flex flex-1 items-center gap-3 rounded-2xl border border-line bg-white p-3">
                          <n.icon className="size-5 shrink-0 text-deep" aria-hidden />
                          <span>
                            <span className="block text-sm font-semibold text-ink">{n.title}</span>
                            <span className="text-xs">{n.text}</span>
                          </span>
                        </div>
                        {i < arr.length - 1 && <ArrowRight className="hidden size-4 shrink-0 text-frost md:block" aria-hidden />}
                      </div>
                    ))}
                  </div>
                  <p>
                    El navegador nunca lee el modelo ni el CSV: todas las predicciones, explicaciones y métricas provienen de la API. Las métricas de
                    validación y del experimento de optimización que la API no expone se muestran como contenido documental, indicando su archivo de origen.
                  </p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="reproducibilidad">
                <AccordionTrigger>Reproducibilidad</AccordionTrigger>
                <AccordionContent className="space-y-2">
                  <p>
                    Configuración congelada, semilla 42 y hashes de la fuente, la configuración y el modelo. Los scripts del repositorio reproducen la
                    validación y el entrenamiento sin volver a abrir el test final, cuya apertura única quedó registrada.
                  </p>
                  <p>Al cargar, la API verifica el SHA-256 del modelo, el orden de las 12 variables y el umbral de decisión.</p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="limitaciones">
                <AccordionTrigger>Alcance y limitaciones</AccordionTrigger>
                <AccordionContent>
                  <ul className="space-y-2">
                    {[
                      "Inferencia retrospectiva sobre la siguiente fecha del CSV: no es una alerta meteorológica oficial ni un pronóstico en tiempo real.",
                      "La zona horaria y la latencia de publicación del producto SENAMHI no están confirmadas.",
                      "La etiqueta usa el mínimo de lecturas horarias, no el mínimo continuo; los días con menos de 20 horas válidas quedan fuera.",
                      "Una sola estación evaluada: los resultados no se generalizan automáticamente a otras localidades.",
                      "En mayo–septiembre del test solo hubo dos días sin helada, lo que limita las conclusiones estacionales.",
                      "No se predicen daños agrícolas ni impactos.",
                      "La validación externa posterior a junio de 2024 está pendiente: no se verificó una serie horaria compatible y no hay métricas recientes.",
                    ].map((l) => (
                      <li key={l} className="flex gap-2">
                        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-ink" aria-hidden />
                        {l}
                      </li>
                    ))}
                  </ul>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="interpretacion">
                <AccordionTrigger>Notas de interpretación responsable</AccordionTrigger>
                <AccordionContent>
                  <ul className="space-y-2">
                    {[
                      "Una probabilidad de 80 % no garantiza una helada: indica que el modelo se inclina hacia esa clase con las señales dadas.",
                      "La balanced accuracy y el Brier describen el conjunto de prueba, no la certeza de una predicción individual.",
                      "Las contribuciones XAI están en log-odds: no son grados ni puntos porcentuales de probabilidad.",
                      "Las explicaciones describen el modelo; no demuestran relaciones de causa y efecto en la atmósfera.",
                      "Las simulaciones del Laboratorio pueden combinar valores físicamente poco plausibles aunque cada campo sea válido.",
                      "Los recuentos de heladas de 2025 publicados por el INEI motivan el estudio, pero no validan el modelo.",
                    ].map((l) => (
                      <li key={l} className="flex gap-2">
                        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-sky-strong" aria-hidden />
                        {l}
                      </li>
                    ))}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </Card>
        </Reveal>

        <Reveal delay={0.08} className="space-y-4">
          <Card>
            <p className="flex items-center gap-2 font-display text-base font-semibold">
              <Layers className="size-5 text-sky-strong" aria-hidden /> Ficha técnica
            </p>
            <dl className="mt-4 space-y-3 text-sm">
              {[
                ["Algoritmo", "Regresión logística"],
                ["Entradas", "12 características"],
                ["Umbral", "0,5"],
                ["Entrenamiento", "2 715 pares · 2015–2022"],
                ["Test final", "545 pares · 2023 – jun. 2024"],
                ["Versión del modelo", health.data?.model_version ?? "—"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-line/60 pb-2 last:border-0">
                  <dt className="text-ink-muted">{k}</dt>
                  <dd className="text-right font-medium text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card>
            <p className="flex items-center gap-2 font-display text-base font-semibold">
              <BookOpen className="size-5 text-sky-strong" aria-hidden /> Limitaciones declaradas por la API
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-ink-soft">
              {(station?.limitations ?? []).map((l) => (
                <li key={l}>• {capitalize(l)}</li>
              ))}
            </ul>
            <Badge tone="outline" className="mt-4 max-w-full truncate">
              API: {getApiBaseUrl()}
            </Badge>
          </Card>
          <Notice tone="scope">Datos SENAMHI bajo licencia Open Data Commons Attribution (ODC-By). Proyecto con fines académicos.</Notice>
        </Reveal>
      </div>
    </>
  );
}
