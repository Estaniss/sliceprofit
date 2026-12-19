"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field, applyServerFieldErrors, fieldA11y, firstError } from "@/components/form-field";
import { ROUTES } from "@/lib/auth/routes";
import { formatDecimalPtBR } from "@/lib/format/number";
import { createPtBrResolver, toPayload, type PtBrFormSpec } from "@/lib/forms/ptbr";
import {
  createLaborOperationAction,
  updateLaborOperationAction,
} from "@/server/actions/operations";
import type { LaborOperationDto } from "@/server/services/catalog";
import { BILLING_TYPE_LABELS, LABOR_OPERATION_KIND_LABELS } from "../labels";
import { BILLING_TYPES, LABOR_OPERATION_KINDS, laborOperationSchema } from "../schemas";

type LaborOperationFormValues = {
  name: string;
  kind: string;
  billingType: string;
  defaultMinutes: string;
  fixedPrice: string;
};

const SPEC: PtBrFormSpec = { optionalDecimals: ["defaultMinutes", "fixedPrice"] };

function defaultValues(operation?: LaborOperationDto): LaborOperationFormValues {
  return {
    name: operation?.name ?? "",
    kind: operation?.kind ?? "PREPARATION",
    billingType: operation?.billingType ?? "TIME",
    defaultMinutes: formatDecimalPtBR(operation?.defaultMinutes, 0),
    fixedPrice: formatDecimalPtBR(operation?.fixedPrice),
  };
}

type Props = { mode: "create" } | { mode: "edit"; operation: LaborOperationDto };

export function LaborOperationForm(props: Props) {
  const operation = props.mode === "edit" ? props.operation : undefined;
  const [serverError, setServerError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const form = useForm<LaborOperationFormValues>({
    resolver: createPtBrResolver<LaborOperationFormValues>(laborOperationSchema, SPEC),
    defaultValues: defaultValues(operation),
  });
  const { errors } = form.formState;
  const billingType = useWatch({ control: form.control, name: "billingType" });

  const onSubmit = form.handleSubmit(() => {
    setServerError(undefined);
    startTransition(async () => {
      const { payload } = toPayload(form.getValues(), SPEC);
      const result = operation
        ? await updateLaborOperationAction(operation.id, payload)
        : await createLaborOperationAction(payload);
      if (result && !result.ok) {
        setServerError(result.error);
        applyServerFieldErrors(form.setError, result.fieldErrors);
      }
    });
  });

  const e = (name: keyof LaborOperationFormValues) => firstError(errors, name);

  // Só o campo da forma de cobrança escolhida aparece; ao trocar, o outro é limpo para não
  // deixar um valor escondido que o servidor recusaria.
  const billingRegistration = form.register("billingType", {
    onChange: (event) => {
      const next = event.target.value;
      form.setValue(next === "TIME" ? "fixedPrice" : "defaultMinutes", "");
      form.clearErrors(["defaultMinutes", "fixedPrice"]);
    },
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-2xl gap-4">
      {serverError ? <Alert>{serverError}</Alert> : null}

      <Field id="name" label="Nome" error={e("name")}>
        <Input
          autoComplete="off"
          placeholder="Lixamento fino"
          {...fieldA11y("name", e("name"))}
          {...form.register("name")}
        />
      </Field>

      <div className="grid gap-4 md:grid-cols-2">
        <Field id="kind" label="Tipo de operação" error={e("kind")}>
          <Select {...fieldA11y("kind", e("kind"))} {...form.register("kind")}>
            {LABOR_OPERATION_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {LABOR_OPERATION_KIND_LABELS[kind]}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="billingType" label="Forma de cobrança" error={e("billingType")}>
          <Select {...fieldA11y("billingType", e("billingType"))} {...billingRegistration}>
            {BILLING_TYPES.map((type) => (
              <option key={type} value={type}>
                {BILLING_TYPE_LABELS[type]}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {billingType === "TIME" ? (
        <Field
          id="defaultMinutes"
          label="Tempo padrão (minutos)"
          error={e("defaultMinutes")}
          hint="Multiplicado pelo custo/hora de mão de obra do perfil de precificação."
        >
          <Input
            inputMode="decimal"
            placeholder="15"
            {...fieldA11y("defaultMinutes", e("defaultMinutes"), true)}
            {...form.register("defaultMinutes")}
          />
        </Field>
      ) : (
        <Field id="fixedPrice" label="Valor fixo (R$)" error={e("fixedPrice")}>
          <Input
            inputMode="decimal"
            placeholder="5,00"
            {...fieldA11y("fixedPrice", e("fixedPrice"))}
            {...form.register("fixedPrice")}
          />
        </Field>
      )}

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : operation ? "Salvar alterações" : "Cadastrar operação"}
        </Button>
        <Link
          href={ROUTES.operations}
          className="inline-flex h-9 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
