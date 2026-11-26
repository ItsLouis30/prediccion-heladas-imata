import { Link, useRouteError } from "react-router-dom";
import { RotateCw, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";

/** Error inesperado de interfaz: mensaje comprensible en lugar de la pantalla técnica del router. */
export function RouteError() {
  const error = useRouteError();
  if (import.meta.env.DEV) console.error(error);
  return (
    <EmptyState
      icon={TriangleAlert}
      title="Esta sección encontró un error inesperado"
      description="No se mostró ningún resultado. Puedes recargar la página o volver al inicio; tus datos no se enviaron a ningún otro servicio."
      action={
        <>
          <Button onClick={() => window.location.reload()}>
            <RotateCw aria-hidden /> Recargar
          </Button>
          <Button asChild variant="outline">
            <Link to="/">Ir al inicio</Link>
          </Button>
        </>
      }
      className="min-h-[50vh] bg-white"
    />
  );
}
