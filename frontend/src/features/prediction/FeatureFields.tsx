import { useId, useState } from "react";
import type { FieldErrors, UseFormRegister, UseFormSetValue } from "react-hook-form";
import { CalendarDays, CloudRain, Droplets, Thermometer, Wand2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { InfoTip } from "@/components/common/InfoTip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FEATURE_GROUPS, FEATURES, type FeatureGroup } from "@/lib/features";
import type { FeatureFormValues } from "@/lib/feature-schema";
import { seasonalComponents } from "@/lib/seasonal";
import { cn } from "@/lib/utils";
import type { FeatureName } from "@/services/api-types";

const GROUP_ICONS: Record<FeatureGroup, LucideIcon> = {
  temperatura: Thermometer,
  humedad: Droplets,
  precipitacion: CloudRain,
  temporal: CalendarDays,
};

interface FeatureFieldsProps {
  register: UseFormRegister<FeatureFormValues>;
  setValue: UseFormSetValue<FeatureFormValues>;
  errors: FieldErrors<FeatureFormValues>;
  /** Errores 422 del servidor asociados a un campo concreto. */
  serverErrors?: Partial<Record<FeatureName, string>>;
  compact?: boolean;
  disabled?: boolean;
}

function SeasonalHelper({ setValue, disabled }: { setValue: UseFormSetValue<FeatureFormValues>; disabled?: boolean }) {
  const id = useId();
  const [date, setDate] = useState("");
  const [applied, setApplied] = useState<{ doy: number } | null>(null);
  return (
    <div className="rounded-xl border border-dashed border-frost bg-white p-3">
      <Label htmlFor={id} className="flex items-center gap-1.5 text-xs">
        Calcular desde una fecha
        <InfoTip>
          Aplica la misma transformación del proyecto: día del año d → sen(2π·d/365,25) y cos(2π·d/365,25). El año no influye, solo el día.
        </InfoTip>
      </Label>
      <div className="mt-2 flex gap-2">
        <Input id={id} type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={disabled} className="h-9 text-xs" />
        <Button
          type="button"
          size="sm"
          variant="soft"
          className="h-9"
          disabled={!date || disabled}
          onClick={() => {
            const s = seasonalComponents(date);
            setValue("day_sin", String(Number(s.day_sin.toFixed(4))), { shouldValidate: true, shouldDirty: true });
            setValue("day_cos", String(Number(s.day_cos.toFixed(4))), { shouldValidate: true, shouldDirty: true });
            setApplied({ doy: s.doy });
          }}
        >
          <Wand2 aria-hidden /> Aplicar
        </Button>
      </div>
      {applied && <p className="mt-1.5 text-xs text-ink-muted" role="status">Día {applied.doy} del año aplicado.</p>}
    </div>
  );
}

/** Los 12 campos agrupados por temperatura, humedad, precipitación y época del año. */
export function FeatureFields({ register, setValue, errors, serverErrors = {}, compact = false, disabled }: FeatureFieldsProps) {
  const prefix = useId();
  return (
    <div className={cn("grid gap-4", !compact && "lg:grid-cols-2")}>
      {FEATURE_GROUPS.map((group) => {
        const Icon = GROUP_ICONS[group.id];
        return (
          <fieldset
            key={group.id}
            className={cn("rounded-2xl border border-line bg-snow/70 p-4", group.id === "temperatura" && !compact && "lg:row-span-3")}
          >
            <legend className="sr-only">{group.title}</legend>
            <div className="mb-3 flex items-center gap-2.5" aria-hidden>
              <span className="grid size-8 place-items-center rounded-xl bg-ice text-deep">
                <Icon className="size-4" />
              </span>
              <div>
                <p className="font-display text-sm font-semibold text-ink">{group.title}</p>
                <p className="text-xs text-ink-muted">{group.description}</p>
              </div>
            </div>
            <div className={cn("grid gap-3", compact ? "sm:grid-cols-2" : group.fields.length > 2 && "sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2")}>
              {group.fields.map((name) => {
                const meta = FEATURES[name];
                const id = `${prefix}-${name}`;
                const error = errors[name]?.message ?? serverErrors[name];
                const unit = meta.unit === "adimensional" ? "" : meta.unit;
                return (
                  <div key={name}>
                    <div className="mb-1.5 flex items-center gap-1">
                      <Label htmlFor={id} className="text-xs sm:text-sm">
                        {compact ? meta.short : meta.label}
                      </Label>
                      <InfoTip label={`Ayuda: ${meta.label}`}>
                        <p>{meta.help}</p>
                        <p className="mt-1 text-white/70">
                          Variable técnica: <code>{name}</code> · {meta.technical}
                          {meta.unit !== "adimensional" ? ` (${meta.unit})` : " (adimensional)"}
                        </p>
                      </InfoTip>
                    </div>
                    <div className="relative">
                      <Input
                        id={id}
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder={meta.placeholder}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? `${id}-error` : undefined}
                        disabled={disabled}
                        className={cn(unit && "pr-16")}
                        {...register(name)}
                      />
                      {unit && (
                        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-ink-muted" aria-hidden>
                          {unit}
                        </span>
                      )}
                    </div>
                    {error && (
                      <p id={`${id}-error`} className="mt-1 text-xs text-coral-ink" role="alert">
                        {error}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            {group.id === "temporal" && (
              <div className="mt-3">
                <SeasonalHelper setValue={setValue} disabled={disabled} />
              </div>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}

export function emptyFieldsNote(count: number) {
  if (count === 0) return "Las 12 variables tienen valor.";
  return `${count} ${count === 1 ? "campo vacío se enviará" : "campos vacíos se enviarán"} como «dato no disponible» y el modelo ${count === 1 ? "lo completará" : "los completará"} con la mediana del entrenamiento.`;
}
