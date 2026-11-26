import { Link } from "react-router-dom";
import { MapPinOff } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <EmptyState
      icon={MapPinOff}
      title="Esta página no existe"
      description="La dirección no corresponde a ninguna sección de Imata."
      action={
        <Button asChild>
          <Link to="/">Volver al inicio</Link>
        </Button>
      }
      className="min-h-[50vh] bg-white"
    />
  );
}
