import type { ReactNode } from "react";
import type { FieldErrors, UseFormSetError, FieldValues, Path } from "react-hook-form";
import { Label } from "@/components/ui/label";
import type { FieldErrors as ServerFieldErrors } from "../types";

type FieldProps = { id: string; label: string; error?: string; children: ReactNode };

/** Rótulo + controle + mensagem de erro associada (aria-describedby é definido no controle). */
export function Field({ id, label, error, children }: FieldProps) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function fieldA11y(id: string, error?: string) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
}

export function firstError<T extends FieldValues>(errors: FieldErrors<T>, name: Path<T>) {
  const entry = errors[name];
  return typeof entry?.message === "string" ? entry.message : undefined;
}

/** Aplica no formulário os erros de campo devolvidos pelo servidor. */
export function applyServerFieldErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fieldErrors: ServerFieldErrors | undefined,
) {
  for (const [name, messages] of Object.entries(fieldErrors ?? {})) {
    const message = messages?.[0];
    if (message) setError(name as Path<T>, { type: "server", message });
  }
}
