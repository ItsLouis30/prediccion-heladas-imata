import { useState } from "react";
import { useLocation } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { FlaskConical } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MultimodelResult } from "@/features/multimodel/MultimodelResult";
import { EMPTY_RIDGE, physicalErrors } from "@/lib/ridge-features";
import { api } from "@/services/api-client";
import type { RidgeFeaturesIn } from "@/services/api-types";
import { RidgeFeatureEditor } from "./RidgeFeatureEditor";

export default function MultimodelLabPage() {
  const location = useLocation();
  const initial = (location.state as { features?: RidgeFeaturesIn; emission_date?: string } | null)?.features;
  const initialDate = (location.state as { emission_date?: string } | null)?.emission_date ?? "";
  const [features, setFeatures] = useState<RidgeFeaturesIn>(initial ?? EMPTY_RIDGE);
  const [submitted, setSubmitted] = useState<RidgeFeaturesIn | null>(null);
  const analysis = useMutation({ mutationFn: (values: RidgeFeaturesIn) => api.multimodelFeatures(values) });
  const errors = physicalErrors(features);
  const changed = submitted !== null && JSON.stringify(features) !== JSON.stringify(submitted);

  function analyze() {
    if (!errors.length) {
      setSubmitted(features);
      analysis.mutate(features);
    }
  }

  return <div className="space-y-6">
    <PageHeader eyebrow="Laboratorio interactivo · Imata V2" title="Explora ambos modelos con un mismo escenario" description="Ajusta observaciones conocidas hasta el día de emisión. La clasificación oficial y Ridge experimental se calculan al confirmar; estas simulaciones no representan un pronóstico operativo." />
    <Card><CardHeader><div><CardTitle className="flex items-center gap-2"><FlaskConical className="size-5 text-sky-strong" aria-hidden /> Escenario de análisis</CardTitle><CardDescription>12 entradas compartidas con logística y 9 características adicionales de Ridge. Ningún ajuste del control envía una solicitud.</CardDescription></div></CardHeader><RidgeFeatureEditor value={features} onChange={setFeatures} initialDate={initialDate} />{errors.length > 0 && <p className="mt-3 text-sm text-coral-ink" role="alert">{errors.join(" ")}</p>}<Button className="mt-5" size="lg" onClick={analyze} disabled={analysis.isPending || errors.length > 0}>{analysis.isPending ? "Calculando…" : "Analizar ambos modelos"}</Button></Card>
    {analysis.isError && <ErrorState error={analysis.error} onRetry={analyze} />}
    {analysis.data && submitted && <div className={changed ? "opacity-60" : ""}><MultimodelResult data={analysis.data} context={{ mode: "features", features: submitted }} />{changed && <p className="mt-2 text-sm text-amber-ink">Has cambiado las entradas: vuelve a analizar para actualizar el resultado.</p>}</div>}
  </div>;
}
