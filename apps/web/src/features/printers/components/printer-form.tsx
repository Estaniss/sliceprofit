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
import { createPrinterAction, updatePrinterAction } from "@/server/actions/printers";
import type { PrinterDto } from "@/server/services/catalog";
import { PRINTER_TECHNOLOGIES, printerSchema } from "../schemas";

// Todos os campos do formulário são texto (o que o usuário digita); a conversão é feita em toPayload.
type PrinterFormValues = {
  name: string;
  manufacturer: string;
  model: string;
  technology: string;
  purchasePrice: string;
  lifespanHours: string;
  averagePowerWatts: string;
  maintenanceCost: string;
  maintenanceIntervalHours: string;
};

const SPEC: PtBrFormSpec = {
  decimals: ["purchasePrice", "averagePowerWatts"],
  defaultedDecimals: ["maintenanceCost"],
  ints: ["lifespanHours"],
  optionalInts: ["maintenanceIntervalHours"],
};

function defaultValues(printer?: PrinterDto): PrinterFormValues {
  return {
    name: printer?.name ?? "",
    manufacturer: printer?.manufacturer ?? "",
    model: printer?.model ?? "",
    technology: printer?.technology ?? "FDM",
    purchasePrice: formatDecimalPtBR(printer?.purchasePrice),
    lifespanHours: printer ? String(printer.lifespanHours) : "",
    averagePowerWatts: formatDecimalPtBR(printer?.averagePowerWatts),
    maintenanceCost: formatDecimalPtBR(printer?.maintenanceCost),
    maintenanceIntervalHours: printer?.maintenanceIntervalHours?.toString() ?? "",
  };
}

type PrinterFormProps = { mode: "create" } | { mode: "edit"; printer: PrinterDto };

export function PrinterForm(props: PrinterFormProps) {
  const printer = props.mode === "edit" ? props.printer : undefined;
  const [serverError, setServerError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const form = useForm<PrinterFormValues>({
    resolver: createPtBrResolver<PrinterFormValues>(printerSchema, SPEC),
    defaultValues: defaultValues(printer),
  });
  const { errors } = form.formState;

  // handleSubmit entrega o resultado já TRANSFORMADO pelo Zod (null, números...), que não é uma
  // entrada válida para o servidor. O payload sai sempre dos textos digitados (getValues).
  const onSubmit = form.handleSubmit(() => {
    setServerError(undefined);
    startTransition(async () => {
      const { payload } = toPayload(form.getValues(), SPEC);
      const result = printer
        ? await updatePrinterAction(printer.id, payload)
        : await createPrinterAction(payload);
      // Em sucesso a action redireciona para a lista; só chegamos aqui com erro.
      if (result && !result.ok) {
        setServerError(result.error);
        applyServerFieldErrors(form.setError, result.fieldErrors);
      }
    });
  });

  const e = (name: keyof PrinterFormValues) => firstError(errors, name);

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-2xl gap-4">
      {serverError ? <Alert>{serverError}</Alert> : null}

      <Field id="name" label="Nome" error={e("name")}>
        <Input autoComplete="off" {...fieldA11y("name", e("name"))} {...form.register("name")} />
      </Field>

      <div className="grid gap-4 md:grid-cols-2">
        <Field id="manufacturer" label="Fabricante (opcional)" error={e("manufacturer")}>
          <Input
            {...fieldA11y("manufacturer", e("manufacturer"))}
            {...form.register("manufacturer")}
          />
        </Field>
        <Field id="model" label="Modelo (opcional)" error={e("model")}>
          <Input {...fieldA11y("model", e("model"))} {...form.register("model")} />
        </Field>
      </div>

      <Field
        id="technology"
        label="Tecnologia"
        error={e("technology")}
        hint="Somente FDM é usada na precificação nesta versão; SLA e MSLA ficam cadastradas para o futuro."
      >
        <Select
          {...fieldA11y("technology", e("technology"), true)}
          {...form.register("technology")}
        >
          {PRINTER_TECHNOLOGIES.map((technology) => (
            <option key={technology} value={technology}>
              {technology}
            </option>
          ))}
        </Select>
      </Field>

      <div className="grid gap-4 md:grid-cols-2">
        <Field id="purchasePrice" label="Valor de compra (R$)" error={e("purchasePrice")}>
          <Input
            inputMode="decimal"
            placeholder="1.800,00"
            {...fieldA11y("purchasePrice", e("purchasePrice"))}
            {...form.register("purchasePrice")}
          />
        </Field>
        <Field
          id="lifespanHours"
          label="Vida útil (horas)"
          error={e("lifespanHours")}
          hint="Horas de impressão até a depreciação total."
        >
          <Input
            inputMode="numeric"
            placeholder="5000"
            {...fieldA11y("lifespanHours", e("lifespanHours"), true)}
            {...form.register("lifespanHours")}
          />
        </Field>
        <Field id="averagePowerWatts" label="Potência média (W)" error={e("averagePowerWatts")}>
          <Input
            inputMode="decimal"
            placeholder="150"
            {...fieldA11y("averagePowerWatts", e("averagePowerWatts"))}
            {...form.register("averagePowerWatts")}
          />
        </Field>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field
          id="maintenanceCost"
          label="Custo de manutenção (R$, opcional)"
          error={e("maintenanceCost")}
        >
          <Input
            inputMode="decimal"
            placeholder="0,00"
            {...fieldA11y("maintenanceCost", e("maintenanceCost"))}
            {...form.register("maintenanceCost")}
          />
        </Field>
        <Field
          id="maintenanceIntervalHours"
          label="Intervalo de manutenção (horas)"
          error={e("maintenanceIntervalHours")}
          hint="Obrigatório quando há custo de manutenção."
        >
          <Input
            inputMode="numeric"
            {...fieldA11y("maintenanceIntervalHours", e("maintenanceIntervalHours"), true)}
            {...form.register("maintenanceIntervalHours")}
          />
        </Field>
      </div>

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : printer ? "Salvar alterações" : "Cadastrar impressora"}
        </Button>
        <Link
          href={ROUTES.printers}
          className="inline-flex h-9 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
