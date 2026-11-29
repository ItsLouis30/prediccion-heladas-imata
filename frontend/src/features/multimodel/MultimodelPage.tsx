import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingState } from "@/components/common/LoadingState";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/services/api-client";

export default function MultimodelPage() {
  const [date, setDate] = useState("2022-08-15");
  const historical = useQuery({ queryKey: ["multimodel-historical", date], queryFn: () => api.multimodelHistorical({ station: "IMATA", emission_date: date }), enabled: false });
  const oof = useQuery({ queryKey: ["multimodel-oof"], queryFn: ({ signal }) => api.multimodelOOF(0, 12, signal), staleTime: 60_000 });
  return <div className="space-y-8">
    <PageHeader eyebrow="Experimento V2" title="Clasificación + Ridge" description="Consulta experimental pretest: la regresión logística oficial se complementa con una estimación de temperatura mínima e intervalo empírico." />
    <Card><CardHeader><CardTitle>Consulta histórica</CardTitle><CardDescription>La fecha se utiliza solo para reconstruir características disponibles hasta t. No es una alerta operativa.</CardDescription></CardHeader><div>
      <div className="flex flex-wrap items-end gap-3"><label className="text-sm font-medium text-ink">Fecha de emisión<input className="mt-1 block rounded-xl border border-line px-3 py-2" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label><button className="rounded-xl bg-blue px-4 py-2 font-medium text-white disabled:opacity-50" onClick={() => historical.refetch()} disabled={historical.isFetching}>Consultar</button></div>
      {historical.isFetching && <LoadingState label="Construyendo características históricas…" />}
      {historical.error && <ErrorState error={historical.error} onRetry={() => historical.refetch()} className="mt-4" />}
      {historical.data && <div className="mt-5 grid gap-4 md:grid-cols-3"><div><p className="text-xs text-ink-muted">Probabilidad logística</p><p className="font-display text-2xl font-semibold text-ink">{(historical.data.logistic.frost_probability * 100).toFixed(1)}%</p></div><div><p className="text-xs text-ink-muted">Ridge (°C)</p><p className="font-display text-2xl font-semibold text-ink">{historical.data.ridge.prediction_c.toFixed(2)} [{historical.data.ridge.lower_c.toFixed(2)}, {historical.data.ridge.upper_c.toFixed(2)}]</p></div><div><p className="text-xs text-ink-muted">Lecturas observadas t+1</p><p className="font-display text-2xl font-semibold text-ink">{historical.data.observed_target_min_c == null ? "—" : `${historical.data.observed_target_min_c.toFixed(2)} °C`}</p></div><p className="md:col-span-3 text-sm text-ink-soft">Concordancia: <strong>{historical.data.agreement}</strong>. Las contribuciones Ridge son una descomposición predictiva, no causal.</p></div>}
    </div></Card>
    <Card><CardHeader><CardTitle>Casos OOF guardados</CardTitle><CardDescription>Doce filas de validación temporal pretest; no contiene el test final.</CardDescription></CardHeader><div>{oof.isLoading ? <LoadingState label="Cargando resultados…" /> : oof.error ? <ErrorState error={oof.error} onRetry={() => oof.refetch()} /> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-line text-ink-muted"><th className="p-2">Fecha</th><th className="p-2">Real °C</th><th className="p-2">Ridge °C</th><th className="p-2">IC empírico</th><th className="p-2">P helada</th><th className="p-2">Acuerdo</th></tr></thead><tbody>{oof.data?.items.map((row) => <tr key={`${row.fold_anio}-${row.target_date}`} className="border-b border-line/70"><td className="p-2">{row.target_date}</td><td className="p-2">{row.observed_min_c.toFixed(2)}</td><td className="p-2">{row.ridge_pred_c.toFixed(2)}</td><td className="p-2">[{row.ridge_lower_c.toFixed(2)}, {row.ridge_upper_c.toFixed(2)}]</td><td className="p-2">{(row.p_logistica * 100).toFixed(1)}%</td><td className="p-2">{row.agreement}</td></tr>)}</tbody></table></div>}</div></Card>
  </div>;
}
