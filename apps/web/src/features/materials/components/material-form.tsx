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
import { createMaterialAction, updateMaterialAction } from "@/server/actions/materials";
import type { MaterialDto } from "@/server/services/catalog";
import { MATERIAL_TYPE_LABELS, WEIGHT_UNIT_LABELS } from "../labels";
import { MATERIAL_TYPES, WEIGHT_UNITS, materialSchema } from "../schemas";

type MaterialFormValues = {
  name: string;
  manufacturer: string;
  type: string;
  color: string;
  purchasePrice: string;
  netWeight: string;
  weightUnit: string;
  density: string;
  wasteRatePct: string;
};

const SPEC: PtBrFormSpec = {
  decimals: ["purchasePrice", "netWeight"],
  optionalDecimals: ["density"],
  defaultedDecimals: ["wasteRatePct"],
};

function defaultValues(material?: MaterialDto): MaterialFormValues {
  return {
    name: material?.name ?? "",
    manufacturer: material?.manufacturer ?? "",
    type: material?.type ?? "PLA",
    color: material?.color ?? "",
    purchasePrice: formatDecimalPtBR(material?.purchasePrice),
    netWeight: formatDecimalPtBR(material?.netWeight, 0),
    weightUnit: material?.weightUnit ?? "KG",
    density: formatDecimalPtBR(material?.density, 0),
    wasteRatePct: formatDecimalPtBR(material?.wasteRatePct, 0),
  };
}

type MaterialFormProps = { mode: "create" } | { mode: "edit"; material: MaterialDto };

export function MaterialForm(props: MaterialFormProps) {
  const material = props.mode === "edit" ? props.material : undefined;
  const [serverError, setServerError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const form = useForm<MaterialFormValues>({
    resolver: createPtBrResolver<MaterialFormValues>(materialSchema, SPEC),
    defaultValues: defaultValues(material),
  });
  const { errors } = form.formState;

  // handleSubmit entrega o resultado já TRANSFORMADO pelo Zod (null, números...), que não é uma
  // entrada válida para o servidor. O payload sai sempre dos textos digitados (getValues).
  const onSubmit = form.handleSubmit(() => {
    setServerError(undefined);
    startTransition(async () => {
      const { payload } = toPayload(form.getValues(), SPEC);
      const result = material
        ? await updateMaterialAction(material.id, payload)
        : await createMaterialAction(payload);
      if (result && !result.ok) {
        setServerError(result.error);
        applyServerFieldErrors(form.setError, result.fieldErrors);
      }
    });
  });

  const e = (name: keyof MaterialFormValues) => firstError(errors, name);

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-2xl gap-4">
      {serverError ? <Alert>{serverError}</Alert> : null}

      <Field id="name" label="Nome" error={e("name")}>
        <Input autoComplete="off" {...fieldA11y("name", e("name"))} {...form.register("name")} />
      </Field>

      <div className="grid gap-4 md:grid-cols-2">
        <Field id="type" label="Tipo" error={e("type")}>
          <Select {...fieldA11y("type", e("type"))} {...form.register("type")}>
            {MATERIAL_TYPES.map((type) => (
              <option key={type} value={type}>
                {MATERIAL_TYPE_LABELS[type]}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="color" label="Cor (opcional)" error={e("color")}>
          <Input {...fieldA11y("color", e("color"))} {...form.register("color")} />
        </Field>
        <Field id="manufacturer" label="Fabricante (opcional)" error={e("manufacturer")}>
          <Input
            {...fieldA11y("manufacturer", e("manufacturer"))}
            {...form.register("manufacturer")}
          />
        </Field>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field id="purchasePrice" label="Preço de compra (R$)" error={e("purchasePrice")}>
          <Input
            inputMode="decimal"
            placeholder="89,90"
            {...fieldA11y("purchasePrice", e("purchasePrice"))}
            {...form.register("purchasePrice")}
          />
        </Field>
        <div className="grid grid-cols-[1fr_6rem] gap-2">
          <Field id="netWeight" label="Peso líquido" error={e("netWeight")}>
            <Input
              inputMode="decimal"
              placeholder="1"
              {...fieldA11y("netWeight", e("netWeight"))}
              {...form.register("netWeight")}
            />
          </Field>
          <Field id="weightUnit" label="Unidade" error={e("weightUnit")}>
            <Select {...fieldA11y("weightUnit", e("weightUnit"))} {...form.register("weightUnit")}>
              {WEIGHT_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {WEIGHT_UNIT_LABELS[unit]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field
          id="wasteRatePct"
          label="Taxa de desperdício (%)"
          error={e("wasteRatePct")}
          hint="Aplicada só quando a perda não está incluída no consumo informado."
        >
          <Input
            inputMode="decimal"
            placeholder="0"
            {...fieldA11y("wasteRatePct", e("wasteRatePct"), true)}
            {...form.register("wasteRatePct")}
          />
        </Field>
        <Field id="density" label="Densidade (g/cm³, opcional)" error={e("density")}>
          <Input
            inputMode="decimal"
            placeholder="1,24"
            {...fieldA11y("density", e("density"))}
            {...form.register("density")}
          />
        </Field>
      </div>

      <p className="text-xs text-muted-foreground">
        O custo por grama é calculado automaticamente e aparece na lista de materiais.
      </p>

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : material ? "Salvar alterações" : "Cadastrar material"}
        </Button>
        <Link
          href={ROUTES.materials}
          className="inline-flex h-9 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
