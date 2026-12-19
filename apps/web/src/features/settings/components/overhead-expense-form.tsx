"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, applyServerFieldErrors, fieldA11y, firstError } from "@/components/form-field";
import { ROUTES } from "@/lib/auth/routes";
import { formatDecimalPtBR } from "@/lib/format/number";
import { createPtBrResolver, toPayload, type PtBrFormSpec } from "@/lib/forms/ptbr";
import {
  createOverheadExpenseAction,
  updateOverheadExpenseAction,
} from "@/server/actions/overhead";
import type { OverheadExpenseDto } from "@/server/services/catalog";
import { overheadExpenseSchema } from "../schemas";

type OverheadFormValues = { name: string; monthlyAmount: string };

const SPEC: PtBrFormSpec = { decimals: ["monthlyAmount"] };

type Props = { mode: "create" } | { mode: "edit"; expense: OverheadExpenseDto };

export function OverheadExpenseForm(props: Props) {
  const expense = props.mode === "edit" ? props.expense : undefined;
  const [serverError, setServerError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const form = useForm<OverheadFormValues>({
    resolver: createPtBrResolver<OverheadFormValues>(overheadExpenseSchema, SPEC),
    defaultValues: {
      name: expense?.name ?? "",
      monthlyAmount: formatDecimalPtBR(expense?.monthlyAmount),
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(() => {
    setServerError(undefined);
    startTransition(async () => {
      const { payload } = toPayload(form.getValues(), SPEC);
      const result = expense
        ? await updateOverheadExpenseAction(expense.id, payload)
        : await createOverheadExpenseAction(payload);
      if (result && !result.ok) {
        setServerError(result.error);
        applyServerFieldErrors(form.setError, result.fieldErrors);
      }
    });
  });

  const e = (name: keyof OverheadFormValues) => firstError(errors, name);

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-md gap-4">
      {serverError ? <Alert>{serverError}</Alert> : null}

      <Field
        id="name"
        label="Despesa"
        error={e("name")}
        hint="Ex.: aluguel, internet, software, contador."
      >
        <Input
          autoComplete="off"
          {...fieldA11y("name", e("name"), true)}
          {...form.register("name")}
        />
      </Field>
      <Field id="monthlyAmount" label="Valor mensal (R$)" error={e("monthlyAmount")}>
        <Input
          inputMode="decimal"
          placeholder="500,00"
          {...fieldA11y("monthlyAmount", e("monthlyAmount"))}
          {...form.register("monthlyAmount")}
        />
      </Field>

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : expense ? "Salvar alterações" : "Cadastrar despesa"}
        </Button>
        <Link
          href={ROUTES.overhead}
          className="inline-flex h-9 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
