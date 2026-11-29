import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { MessageCircle, RotateCcw, Send, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/services/api-client";
import type { AssistantContext, AssistantOut } from "@/services/api-types";

const QUESTIONS = ["¿Por qué se estima una helada?", "¿Qué variables influyeron más?", "¿Qué significa este intervalo?", "¿Qué limitaciones tiene esta estimación?"];
type Turn = { role: "user" | "assistant"; text: string };

export function AssistantPanel({ context }: { context: AssistantContext }) {
  const contextKey = JSON.stringify(context);
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const report = useQuery({ queryKey: ["assistant-report", contextKey], queryFn: () => api.assistant(context, { question: "Explica este caso y recomienda cómo interpretarlo.", history: [] }), staleTime: 300_000, retry: false });
  const chat = useMutation({ mutationFn: (text: string) => api.assistant(context, { question: text, history: turns.slice(-6) }), onSuccess: (reply, text) => { setTurns((prior) => [...prior, { role: "user", text }, { role: "assistant", text: reply.answer }]); setQuestion(""); } });
  useEffect(() => { setQuestion(""); setTurns([]); chat.reset(); }, [contextKey]); // cada consulta abre una conversación nueva
  function ask(event: FormEvent) { event.preventDefault(); const text = question.trim(); if (text && !chat.isPending) chat.mutate(text); }
  const value: AssistantOut | undefined = report.data;
  return <Card className="border-frost/70 bg-gradient-to-br from-white to-ice/50">
    <CardHeader><div><CardTitle className="flex items-center gap-2"><Sparkles className="size-5 text-sky-strong" aria-hidden /> Interpretación y recomendaciones</CardTitle><CardDescription>El asistente explica resultados ya calculados; nunca modifica las predicciones.</CardDescription></div><Badge tone="outline">{value?.provider_status === "gemini" ? "Gemini" : "Respaldo determinista"}</Badge></CardHeader>
    {report.isPending ? <p className="text-sm text-ink-muted" role="status">Preparando una explicación del caso…</p> : value ? <div className="space-y-3 text-sm leading-relaxed text-ink-soft"><p>{value.answer}</p><ul className="list-disc space-y-1 pl-5">{value.recommendations.map((item) => <li key={item}>{item}</li>)}</ul></div> : <p className="text-sm text-ink-muted">La explicación adicional no está disponible. Los resultados y la interpretación local permanecen visibles.</p>}
    <details className="mt-5 border-t border-line pt-4"><summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-deep"><MessageCircle className="size-4" aria-hidden /> Preguntar sobre este resultado</summary><div className="mt-4 space-y-3"><div className="flex flex-wrap gap-2">{QUESTIONS.map((item) => <Button key={item} variant="outline" size="sm" type="button" onClick={() => setQuestion(item)}>{item}</Button>)}</div><div aria-live="polite" className="max-h-64 space-y-2 overflow-y-auto">{turns.map((turn, index) => <p key={`${index}-${turn.role}`} className={`rounded-xl p-3 text-sm ${turn.role === "user" ? "bg-ice text-deep" : "bg-white text-ink-soft"}`}><strong>{turn.role === "user" ? "Pregunta" : "Asistente"}: </strong>{turn.text}</p>)}</div>{chat.isError && <p className="text-sm text-coral-ink">No se pudo consultar al asistente. Los resultados del modelo siguen disponibles.</p>}<form onSubmit={ask} className="flex flex-wrap gap-2"><label className="min-w-[220px] flex-1 text-xs font-medium text-ink-muted">Pregunta sobre este caso<input className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink" value={question} maxLength={500} onChange={(event) => setQuestion(event.target.value)} placeholder="Escribe una pregunta breve" /></label><Button className="self-end" type="submit" disabled={!question.trim() || chat.isPending}><Send className="size-4" aria-hidden /> {chat.isPending ? "Consultando…" : "Preguntar"}</Button></form><Button variant="ghost" size="sm" type="button" onClick={() => { setTurns([]); setQuestion(""); chat.reset(); }}><RotateCcw className="size-4" aria-hidden /> Limpiar conversación</Button><p className="text-xs text-ink-muted">No incluyas datos personales. Las respuestas pueden usar un servicio externo si está habilitado; comprueba siempre las cifras en las tarjetas del modelo.</p></div></details>
  </Card>;
}
