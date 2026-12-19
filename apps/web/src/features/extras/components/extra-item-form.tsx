"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field, applyServerFieldErrors, fieldA11y, firstError } from "@/components/form-field";
import { ROUTES } from "@/lib/auth/routes";
import { formatDecimalPtBR } from "@/lib/format/number";
import { createPtBrResolver, toPayload, type PtBrFormSpec } from "@/lib/forms/ptbr";
import { createExtraItemAction, updateExtraItemAction } from "@/server/actions/extras";
import type { ExtraItemDto } from "@/server/services/catalog";
import { EXTRA_ITEM_CATEGORY_LABELS } from "../labels";
import { EXTRA_ITEM_CATEGORIES, extraItemSchema } from "../schemas";

type ExtraItemFormValues = { name: string; category: string; unitLabel: string; unitPrice: string };

const SPEC: PtBrFormSpec = { decimals: ["unitPrice"] };

function defaultValues(item?: ExtraItemDto): ExtraItemFormValues {
  return {
    name: item?.name ?? "",
    category: item?.category ?? "SCREW",
    unitLabel: item?.unitLabel ?? "un",
    unitPrice: formatDecimalPtBR(item?.unitPrice, 2),
  };
}

type Props = { mode: "create" } | { mode: "edit"; item: ExtraItemDto };

export function ExtraItemForm(props: Props) {
  const item = props.mode === "edit" ? props.item : undefined;
  const [serverError, setServerError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const form = useForm<ExtraItemFormValues>({
    resolver: createPtBrResolver<ExtraItemFormValues>(extraItemSchema, SPEC),
    defaultValues: defaultValues(item),
  });
  const { errors } = form.formState;

  // O payload sai dos textos digitados, não do resultado transformado pelo Zod.
  const onSubmit = form.handleSubmit(() => {
    setServerError(undefined);
    startTransition(async () => {
      const { payload } = toPayload(form.getValues(), SPEC);
      const result = item
        ? await updateExtraItemAction(item.id, payload)
        : await createExtraItemAction(payload);
      if (result && !result.ok) {
        setServerError(result.error);
        applyServerFieldErrors(form.setError, result.fieldErrors);
      }
    });
  });

  const e = (name: keyof ExtraItemFormValues) => firstError(errors, name);

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-2xl gap-4">
      {serverError ? <Alert>{serverError}</Alert> : null}

      <Field id="name" label="Nome" error={e("name")}>
        <Input
          autoComplete="off"
          placeholder="Parafuso M3 x 10"
          {...fieldA11y("name", e("name"))}
          {...form.register("name")}
        />
      </Field>

      <div className="grid gap-4 md:grid-cols-3">
        <Field id="category" label="Categoria" error={e("category")}>
          <Select {...fieldA11y("category", e("category"))} {...form.register("category")}>
            {EXTRA_ITEM_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {EXTRA_ITEM_CATEGORY_LABELS[category]}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="unitLabel" label="Unidade" error={e("unitLabel")} hint="Ex.: un, ml, folha.">
          <Input
            {...fieldA11y("unitLabel", e("unitLabel"), true)}
            {...form.register("unitLabel")}
          />
        </Field>
        <Field id="unitPrice" label="Preço por unidade (R$)" error={e("unitPrice")}>
          <Input
            inputMode="decimal"
            placeholder="0,15"
            {...fieldA11y("unitPrice", e("unitPrice"))}
            {...form.register("unitPrice")}
          />
        </Field>
      </div>

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : item ? "Salvar alterações" : "Cadastrar item"}
        </Button>
        <Link
          href={ROUTES.extras}
          className="inline-flex h-9 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
