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
import { createPricingProfileAction, updatePricingProfileAction } from "@/server/actions/profiles";
import type { PricingProfileDto } from "@/server/services/catalog";
import { pricingProfileSchema } from "../schemas";

type PricingProfileFormValues = {
  name: string;
  profitMarginPct: string;
  failureRatePct: string;
  laborHourlyRate: string;
  energyTariffKwh: string;
  productiveHoursPerMonth: string;
  taxPct: string;
  marketplaceFeePct: string;
  paymentFeePct: string;
  fixedFeePerTransaction: string;
};

const SPEC: PtBrFormSpec = {
  decimals: ["profitMarginPct", "laborHourlyRate", "energyTariffKwh", "productiveHoursPerMonth"],
  defaultedDecimals: [
    "failureRatePct",
    "taxPct",
    "marketplaceFeePct",
    "paymentFeePct",
    "fixedFeePerTransaction",
  ],
};

function defaultValues(profile?: PricingProfileDto): PricingProfileFormValues {
  return {
    name: profile?.name ?? "",
    profitMarginPct: formatDecimalPtBR(profile?.profitMarginPct, 0),
    failureRatePct: formatDecimalPtBR(profile?.failureRatePct, 0),
    laborHourlyRate: formatDecimalPtBR(profile?.laborHourlyRate),
    energyTariffKwh: formatDecimalPtBR(profile?.energyTariffKwh, 2),
    productiveHoursPerMonth: formatDecimalPtBR(profile?.productiveHoursPerMonth, 0),
    taxPct: formatDecimalPtBR(profile?.taxPct, 0),
    marketplaceFeePct: formatDecimalPtBR(profile?.marketplaceFeePct, 0),
    paymentFeePct: formatDecimalPtBR(profile?.paymentFeePct, 0),
    fixedFeePerTransaction: formatDecimalPtBR(profile?.fixedFeePerTransaction),
  };
}

type Props = { mode: "create" } | { mode: "edit"; profile: PricingProfileDto };

export function PricingProfileForm(props: Props) {
  const profile = props.mode === "edit" ? props.profile : undefined;
  const [serverError, setServerError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const form = useForm<PricingProfileFormValues>({
    resolver: createPtBrResolver<PricingProfileFormValues>(pricingProfileSchema, SPEC),
    defaultValues: defaultValues(profile),
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(() => {
    setServerError(undefined);
    startTransition(async () => {
      const { payload } = toPayload(form.getValues(), SPEC);
      const result = profile
        ? await updatePricingProfileAction(profile.id, payload)
        : await createPricingProfileAction(payload);
      if (result && !result.ok) {
        setServerError(result.error);
        applyServerFieldErrors(form.setError, result.fieldErrors);
      }
    });
  });

  const e = (name: keyof PricingProfileFormValues) => firstError(errors, name);
  const decimal = (name: keyof PricingProfileFormValues, placeholder: string) => ({
    inputMode: "decimal" as const,
    placeholder,
    ...fieldA11y(name, e(name)),
    ...form.register(name),
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-2xl gap-6">
      {serverError ? <Alert>{serverError}</Alert> : null}

      <Field
        id="name"
        label="Nome do perfil"
        error={e("name")}
        hint="Ex.: Venda direta, Marketplace, Encomenda personalizada."
      >
        <Input
          autoComplete="off"
          {...fieldA11y("name", e("name"), true)}
          {...form.register("name")}
        />
      </Field>

      <fieldset className="grid gap-4">
        <legend className="mb-1 text-sm font-medium">Custos de produção</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            id="laborHourlyRate"
            label="Custo/hora de mão de obra (R$)"
            error={e("laborHourlyRate")}
          >
            <Input {...decimal("laborHourlyRate", "30,00")} />
          </Field>
          <Field
            id="energyTariffKwh"
            label="Tarifa de energia (R$/kWh)"
            error={e("energyTariffKwh")}
          >
            <Input {...decimal("energyTariffKwh", "0,95")} />
          </Field>
          <Field
            id="productiveHoursPerMonth"
            label="Horas produtivas por mês"
            error={e("productiveHoursPerMonth")}
            hint="Usadas para ratear as despesas indiretas (cadastradas em Despesas)."
          >
            <Input
              inputMode="decimal"
              placeholder="160"
              {...fieldA11y("productiveHoursPerMonth", e("productiveHoursPerMonth"), true)}
              {...form.register("productiveHoursPerMonth")}
            />
          </Field>
          <Field id="failureRatePct" label="Taxa de falha (%)" error={e("failureRatePct")}>
            <Input {...decimal("failureRatePct", "0")} />
          </Field>
        </div>
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-1 text-sm font-medium">Preço de venda</legend>
        <p className="-mt-2 text-xs text-muted-foreground">
          Informe as alíquotas e taxas do seu caso; o sistema não presume valores. Margem, impostos
          e taxas percentuais devem somar menos de 100%.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <Field id="profitMarginPct" label="Margem de lucro (%)" error={e("profitMarginPct")}>
            <Input {...decimal("profitMarginPct", "40")} />
          </Field>
          <Field id="taxPct" label="Impostos (%)" error={e("taxPct")}>
            <Input {...decimal("taxPct", "0")} />
          </Field>
          <Field
            id="marketplaceFeePct"
            label="Taxa de marketplace (%)"
            error={e("marketplaceFeePct")}
          >
            <Input {...decimal("marketplaceFeePct", "0")} />
          </Field>
          <Field id="paymentFeePct" label="Taxa de pagamento (%)" error={e("paymentFeePct")}>
            <Input {...decimal("paymentFeePct", "0")} />
          </Field>
          <Field
            id="fixedFeePerTransaction"
            label="Taxa fixa por transação (R$)"
            error={e("fixedFeePerTransaction")}
          >
            <Input {...decimal("fixedFeePerTransaction", "0,00")} />
          </Field>
        </div>
      </fieldset>

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : profile ? "Salvar alterações" : "Cadastrar perfil"}
        </Button>
        <Link
          href={ROUTES.profiles}
          className="inline-flex h-9 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
