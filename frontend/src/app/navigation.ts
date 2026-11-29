import { BarChart3, BookOpen, CalendarSearch, FlaskConical, House, Lightbulb, GitCompareArrows } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  description: string;
  icon: LucideIcon;
}

/** Rutas del cliente (no son endpoints de FastAPI). Información va al final. */
export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Inicio", description: "Qué es Imata y qué puede hacer el sistema", icon: House },
  { to: "/historica", label: "Predicción histórica", description: "Consulta una fecha del registro SENAMHI", icon: CalendarSearch },
  { to: "/laboratorio", label: "Laboratorio", description: "Simula condiciones y compara escenarios", icon: FlaskConical },
  { to: "/explicabilidad", label: "Explicabilidad", description: "Qué factores influyen en el modelo", icon: Lightbulb },
  { to: "/evaluacion", label: "Evaluación", description: "Cómo rindió el modelo en datos nunca vistos", icon: BarChart3 },
  { to: "/multimodelo", label: "Multimodelo experimental", description: "Ridge e intervalos sobre validación pretest", icon: GitCompareArrows },
  { to: "/informacion", label: "Información", description: "Metodología, fuentes y limitaciones", icon: BookOpen },
];
