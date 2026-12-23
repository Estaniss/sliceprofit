"use client";

import { useState, useTransition, type ReactNode } from "react";
import { get, useFieldArray, useForm, useWatch } from "react-hook-form";
import { Field, fieldA11y } from "@/components/form-field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatBRL, formatDecimalPtBR } from "@/lib/format/number";
import { calculateAction } from "@/server/actions/calculator";
import {
  buildCalculationRequest,
  calculatorResolver,
  serverErrorsToFormPaths,
  type CalculatorFormValues,
} from "../form-values";
import type { CalculationData, CalculatorOptions } from "../types";
import { CalculatorResult } from "./calculator-result";
import { ExtraLine, MaterialLine, OperationLine } from "./calculator-lines";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const id = `section-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="grid gap-4 rounded-lg border bg-card p-5">
      <div>
        <h2 id={id} className="text-base font-semibold">
          {title}
        </h2>
        {description ? <p className="mt-1 text-xs text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

function emptyMaterial() {
  return { materialId: "", grams: "", wasteIncluded: false };
}

export function CalculatorForm({ options }: { options: CalculatorOptions }) {
  const firstPrinter = options.printers.find((printer) => printer.technology === "FDM");
  const form = useForm<CalculatorFormValues>({
    resolver: calculatorResolver,
    defaultValues: {
      partName: "",
      quantity: "1",
      printerId: firstPrinter?.id ?? "",
      printHours: "",
      printMinutes: "",
      materials: [emptyMaterial()],
      operations: [],
      extras: [],
      profileId: options.profiles[0]?.id ?? "",
      batchQuantities: "",
    },
  });
  const materials = useFieldArray({ control: form.control, name: "materials" });
  const operations = useFieldArray({ control: form.control, name: "operations" });
  const extras = useFieldArray({ control: form.control, name: "extras" });

  const [data, setData] = useState<CalculationData>();
  const [lastRequest, setLastRequest] = useState<Record<string, unknown>>();
  const [calculatedSnapshot, setCalculatedSnapshot] = useState<string>();
  const [serverError, setServerError] = useState<string>();
  const [discountError, setDiscountError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const [discountPending, startDiscountTransition] = useTransition();

  // O resultado fica "desatualizado" quando o formulário muda depois do cálculo.
  const snapshot = JSON.stringify(useWatch({ control: form.control }));
  const stale = data !== undefined && calculatedSnapshot !== snapshot;

  const profileId = useWatch({ control: form.control, name: "profileId" });
  const profile = options.profiles.find((item) => item.id === profileId);

  const errorAt = (path: string) =>
    (get(form.formState.errors, path) as { message?: string } | undefined)?.message;
  const listError = (name: "materials" | "operations" | "extras") =>
    errorAt(`${name}.root`) ?? errorAt(name);

  const onSubmit = form.handleSubmit(() => {
    setServerError(undefined);
    startTransition(async () => {
      const { payload } = buildCalculationRequest(form.getValues());
      const result = await calculateAction(payload);
      if (result.ok) {
        setData(result.data);
        setLastRequest(payload);
        setCalculatedSnapshot(snapshot);
        return;
      }
      setServerError(result.error);
      for (const { path, message } of serverErrorsToFormPaths(result.fieldErrors)) {
        form.setError(path as never, { type: "server", message });
      }
    });
  });

  const applyDiscount = (discount: { type: "PERCENT" | "AMOUNT"; value: string } | null) => {
    if (!lastRequest) return;
    setDiscountError(undefined);
    startDiscountTransition(async () => {
      const result = await calculateAction(discount ? { ...lastRequest, discount } : lastRequest);
      if (result.ok) setData(result.data);
      else {
        setDiscountError(
          result.fieldErrors?.["discount.value"]?.[0] ??
            result.error ??
            "Não foi possível aplicar o desconto.",
        );
      }
    });
  };

  const quantityError = errorAt("quantity");
  const printerError = errorAt("printerId");
  const hoursError = errorAt("printHours");
  const minutesError = errorAt("printMinutes");
  const profileError = errorAt("profileId");
  const batchError = errorAt("batchQuantities");

  return (
    <div className="grid gap-8">
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        {serverError ? <Alert>{serverError}</Alert> : null}

        <Section title="1. Dados da peça">
          <div className="grid gap-4 md:grid-cols-[1fr_10rem]">
            <Field id="partName" label="Nome da peça (opcional)" error={errorAt("partName")}>
              <Input
                autoComplete="off"
                placeholder="Suporte de fone"
                {...fieldA11y("partName", errorAt("partName"))}
                {...form.register("partName")}
              />
            </Field>
            <Field id="quantity" label="Quantidade" error={quantityError}>
              <Input
                inputMode="numeric"
                {...fieldA11y("quantity", quantityError)}
                {...form.register("quantity")}
              />
            </Field>
          </div>
        </Section>

        <Section title="2. Impressora e tempo">
          <div className="grid gap-4 md:grid-cols-[1fr_8rem_8rem]">
            <Field
              id="printerId"
              label="Impressora"
              error={printerError}
              hint="Somente FDM é usada na precificação nesta versão."
            >
              <Select
                {...fieldA11y("printerId", printerError, true)}
                {...form.register("printerId")}
              >
                <option value="">Selecione…</option>
                {options.printers.map((printer) => (
                  <option
                    key={printer.id}
                    value={printer.id}
                    disabled={printer.technology !== "FDM"}
                  >
                    {printer.name}
                    {printer.technology !== "FDM" ? ` (${printer.technology}, não suportada)` : ""}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="printHours" label="Horas de impressão" error={hoursError}>
              <Input
                inputMode="numeric"
                placeholder="4"
                {...fieldA11y("printHours", hoursError)}
                {...form.register("printHours")}
              />
            </Field>
            <Field id="printMinutes" label="Minutos de impressão" error={minutesError}>
              <Input
                inputMode="numeric"
                placeholder="30"
                {...fieldA11y("printMinutes", minutesError)}
                {...form.register("printMinutes")}
              />
            </Field>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">Tempo de impressão de uma unidade.</p>
        </Section>

        <Section
          title="3. Materiais"
          description="Informe o consumo total previsto por unidade, incluindo suportes, brim, raft e purga."
        >
          {listError("materials") ? <Alert>{listError("materials")}</Alert> : null}
          {materials.fields.map((field, index) => (
            <MaterialLine
              key={field.id}
              index={index}
              form={form}
              options={options}
              onRemove={() => materials.remove(index)}
            />
          ))}
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => materials.append(emptyMaterial())}
            >
              Adicionar material
            </Button>
          </div>
        </Section>

        <Section
          title="4. Acabamentos e extras"
          description="Mão de obra e insumos além do filamento. Tudo é opcional."
        >
          <h3 className="text-sm font-medium">Operações (mão de obra)</h3>
          {listError("operations") ? <Alert>{listError("operations")}</Alert> : null}
          {options.operations.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhuma operação ativa cadastrada.</p>
          ) : null}
          {operations.fields.map((field, index) => (
            <OperationLine
              key={field.id}
              index={index}
              form={form}
              options={options}
              onRemove={() => operations.remove(index)}
            />
          ))}
          {options.operations.length > 0 ? (
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => operations.append({ operationId: "", scope: "UNIT", minutes: "" })}
              >
                Adicionar operação
              </Button>
            </div>
          ) : null}

          <h3 className="mt-2 text-sm font-medium">Itens extras</h3>
          {listError("extras") ? <Alert>{listError("extras")}</Alert> : null}
          {options.extras.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhum item extra ativo cadastrado.</p>
          ) : null}
          {extras.fields.map((field, index) => (
            <ExtraLine
              key={field.id}
              index={index}
              form={form}
              options={options}
              onRemove={() => extras.remove(index)}
            />
          ))}
          {options.extras.length > 0 ? (
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => extras.append({ extraItemId: "", scope: "UNIT", quantity: "" })}
              >
                Adicionar item extra
              </Button>
            </div>
          ) : null}
        </Section>

        <Section title="5. Configurações comerciais">
          <Field id="profileId" label="Perfil de precificação" error={profileError}>
            <Select {...fieldA11y("profileId", profileError)} {...form.register("profileId")}>
              <option value="">Selecione…</option>
              {options.profiles.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
          {profile ? (
            <p className="text-xs text-muted-foreground" data-testid="profile-summary">
              Margem {formatDecimalPtBR(profile.profitMarginPct, 0)}% · falha{" "}
              {formatDecimalPtBR(profile.failureRatePct, 0)}% · mão de obra{" "}
              {formatBRL(profile.laborHourlyRate)}/h · energia {formatBRL(profile.energyTariffKwh)}
              /kWh · {formatDecimalPtBR(profile.productiveHoursPerMonth, 0)} h produtivas/mês ·
              impostos {formatDecimalPtBR(profile.taxPct, 0)}% · marketplace{" "}
              {formatDecimalPtBR(profile.marketplaceFeePct, 0)}% · pagamento{" "}
              {formatDecimalPtBR(profile.paymentFeePct, 0)}% · taxa fixa{" "}
              {formatBRL(profile.fixedFeePerTransaction)}. Despesas fixas mensais:{" "}
              {formatBRL(options.monthlyFixedExpenses)} (soma das despesas indiretas ativas).
            </p>
          ) : null}
          <Field
            id="batchQuantities"
            label="Simular outras quantidades (opcional)"
            error={batchError}
            hint="Separe por vírgula, por exemplo: 1, 5, 10, 50. Cada quantidade é recalculada por completo."
          >
            <Input
              placeholder="1, 5, 10"
              {...fieldA11y("batchQuantities", batchError, true)}
              {...form.register("batchQuantities")}
            />
          </Field>
        </Section>

        <div>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Calculando…" : "Calcular"}
          </Button>
        </div>
      </form>

      {data ? (
        <CalculatorResult
          data={data}
          stale={stale}
          discountPending={discountPending}
          discountError={discountError}
          onDiscount={applyDiscount}
        />
      ) : null}
    </div>
  );
}
