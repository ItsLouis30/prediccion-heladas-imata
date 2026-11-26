import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { ExplanationOut, FeaturesIn } from "@/services/api-types";

/**
 * Última explicación local obtenida en Predicción histórica o Laboratorio.
 * Solo vive en memoria durante la sesión; no se persiste.
 */
export interface LocalExplanationRecord {
  origin: "historica" | "laboratorio";
  explanation: ExplanationOut;
  /** Vector enviado (solo Laboratorio) para poder repetir la consulta. */
  input?: FeaturesIn;
  receivedAt: number;
}

interface ExplanationContextValue {
  last: LocalExplanationRecord | null;
  setLast: (record: LocalExplanationRecord | null) => void;
}

const ExplanationContext = createContext<ExplanationContextValue | null>(null);

export function ExplanationProvider({ children }: { children: ReactNode }) {
  const [last, setLast] = useState<LocalExplanationRecord | null>(null);
  const value = useMemo(() => ({ last, setLast }), [last]);
  return <ExplanationContext.Provider value={value}>{children}</ExplanationContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLastExplanation() {
  const ctx = useContext(ExplanationContext);
  if (!ctx) throw new Error("useLastExplanation requiere ExplanationProvider");
  return ctx;
}
