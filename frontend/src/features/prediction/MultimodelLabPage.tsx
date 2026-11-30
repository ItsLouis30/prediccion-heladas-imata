import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { FlaskConical, WandSparkles } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MultimodelResult } from "@/features/multimodel/MultimodelResult";
import { EMPTY_RIDGE, physicalErrors, RIDGE_NAMES } from "@/lib/ridge-features";
import { api } from "@/services/api-client";
import { FEATURE_NAMES, type RidgeFeaturesIn } from "@/services/api-types";
import { RidgeFeatureEditor } from "./RidgeFeatureEditor";

export default function MultimodelLabPage() {
  const location = useLocation();
  const initial = (location.state as { features?: RidgeFeaturesIn; emission_date?: string } | null)?.features;
  const initialDate = (location.state as { emission_date?: string } | null)?.emission_date ?? "";
  const [features, setFeatures] = useState<RidgeFeaturesIn>(initial ?? EMPTY_RIDGE);
  const [submitted, setSubmitted] = useState<RidgeFeaturesIn | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const analysis = useMutation({ mutationFn: (values: RidgeFeaturesIn) => api.multimodelFeatures(values) });
  const errors = physicalErrors(features);
  const hasInput = RIDGE_NAMES.some((name) => features[name] !== null);
  const changed = submitted !== null && JSON.stringify(features) !== JSON.stringify(submitted);
  const logisticAvailable = FEATURE_NAMES.filter((name) => features[name] !== null).length;
  const ridgeAvailable = RIDGE_NAMES.filter((name) => features[name] !== null).length;
  const calculatedNames = ["tmin_mean3", "tmin_delta1", "tmin_delta2", "tmin_std3", "temp_range_t", "day_sin", "day_cos"] as const;
  const calculated = calculatedNames.filter((name) => features[name] !== null).length;

  useEffect(() => {
    if (!analysis.data || !resultRef.current) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    resultRef.current.scrollIntoView?.({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [analysis.data]);

  function analyze() {
      if (!errors.length && hasInput) {
      setSubmitted(features);
      analysis.mutate(features);
    }
  }

  return <div className="space-y-6">
    <PageHeader eyebrow="Laboratorio interactivo · Imata V2" title="Explora ambos modelos con un mismo escenario" description="Ajusta observaciones conocidas hasta el día de emisión. La clasificación oficial y Ridge experimental se calculan al confirmar; estas simulaciones no representan un pronóstico operativo." />
    <Card><CardHeader><div><CardTitle className="flex items-center gap-2"><FlaskConical className="size-5 text-sky-strong" aria-hidden /> Escenario de análisis</CardTitle><CardDescription>Ingresa condiciones conocidas hasta el día de emisión. Las variables adicionales permanecen organizadas en apartados desplegables.</CardDescription></div></CardHeader><RidgeFeatureEditor value={features} onChange={setFeatures} initialDate={initialDate} />{errors.length > 0 && <p className="mt-3 text-sm text-coral-ink" role="alert">{errors.join(" ")}</p>}{!hasInput && <p className="mt-4 text-sm text-amber-ink">Ingresa al menos una condición o carga los valores de referencia antes de analizar. Un formulario vacío no representa un escenario personalizado.</p>}<div className="mt-5 flex flex-wrap items-center gap-3"><Button className="shadow-sm" size="lg" onClick={analyze} disabled={analysis.isPending || errors.length > 0 || !hasInput}><WandSparkles className="size-5" aria-hidden />{analysis.isPending ? "Calculando…" : "Simular predicción"}</Button><div className="flex flex-wrap gap-x-3 gap-y-1 rounded-xl border border-line bg-snow px-3 py-2 text-xs text-ink-soft"><span><strong className="text-ink">Logística:</strong> {logisticAvailable}/12 disponibles · {12 - logisticAvailable} por imputar</span><span><strong className="text-ink">Ridge:</strong> {ridgeAvailable}/21 disponibles · {21 - ridgeAvailable} por imputar</span><span><strong className="text-ink">Calculadas:</strong> {calculated}</span></div></div></Card>
    {analysis.isError && <ErrorState error={analysis.error} onRetry={analyze} />}
    {analysis.data && submitted && <div ref={resultRef} className={changed ? "scroll-mt-5 opacity-60" : "scroll-mt-5"}><MultimodelResult data={analysis.data} context={{ mode: "features", features: submitted }} />{changed && <p className="mt-2 text-sm text-amber-ink">Has cambiado las entradas: vuelve a analizar para actualizar el resultado.</p>}</div>}
  </div>;
}
