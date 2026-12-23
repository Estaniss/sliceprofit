"use client";

import { get, useWatch, type UseFormReturn } from "react-hook-form";
import { Field, fieldA11y } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { MATERIAL_TYPE_LABELS } from "@/features/materials/labels";
import { formatBRL, formatDecimalPtBR } from "@/lib/format/number";
import { EXTRA_SCOPE_LABELS, SCOPE_LABELS } from "../labels";
import type { CalculatorFormValues } from "../form-values";
import type { CalculatorOptions } from "../types";

type LineProps = {
  index: number;
  form: UseFormReturn<CalculatorFormValues>;
  options: CalculatorOptions;
  onRemove: () => void;
};

const errorAt = (form: UseFormReturn<CalculatorFormValues>, path: string): string | undefined =>
  (get(form.formState.errors, path) as { message?: string } | undefined)?.message;

function RemoveButton({ onRemove, label }: { onRemove: () => void; label: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onRemove}
      aria-label={label}
      className="self-end"
    >
      Remover
    </Button>
  );
}

export function MaterialLine({ index, form, options, onRemove }: LineProps) {
  const base = `materials.${index}` as const;
  const materialError = errorAt(form, `${base}.materialId`);
  const gramsError = errorAt(form, `${base}.grams`);

  return (
    <div className="grid gap-3 rounded-md border p-4 md:grid-cols-[1fr_12rem_auto]">
      <Field id={`${base}-material`} label={`Material ${index + 1}`} error={materialError}>
        <Select
          {...fieldA11y(`${base}-material`, materialError)}
          {...form.register(`${base}.materialId`)}
        >
          <option value="">Selecione…</option>
          {options.materials.map((material) => (
            <option key={material.id} value={material.id}>
              {material.name} · {MATERIAL_TYPE_LABELS[material.type]} ·{" "}
              {formatBRL(material.costPerGram)}/g
            </option>
          ))}
        </Select>
      </Field>
      <Field id={`${base}-grams`} label="Consumo total por unidade (g)" error={gramsError}>
        <Input
          inputMode="decimal"
          placeholder="40"
          {...fieldA11y(`${base}-grams`, gramsError)}
          {...form.register(`${base}.grams`)}
        />
      </Field>
      <RemoveButton onRemove={onRemove} label={`Remover material ${index + 1}`} />
      <label className="flex items-start gap-2 text-xs md:col-span-3">
        <input type="checkbox" className="mt-0.5" {...form.register(`${base}.wasteIncluded`)} />
        <span>
          A perda (suportes, purga e desperdício) já está incluída neste consumo. Marque para não
          aplicar a taxa de desperdício do cadastro de novo.
        </span>
      </label>
    </div>
  );
}

export function OperationLine({ index, form, options, onRemove }: LineProps) {
  const base = `operations.${index}` as const;
  const operationId = useWatch({ control: form.control, name: `${base}.operationId` });
  const operation = options.operations.find((item) => item.id === operationId);
  const operationError = errorAt(form, `${base}.operationId`);
  const minutesError = errorAt(form, `${base}.minutes`);
  const scopeError = errorAt(form, `${base}.scope`);

  const operationRegistration = form.register(`${base}.operationId`, {
    onChange: (event) => {
      const next = options.operations.find((item) => item.id === event.target.value);
      form.setValue(`${base}.minutes`, "");
      form.setValue(`${base}.scope`, next?.kind === "PREPARATION" ? "JOB" : "UNIT");
    },
  });

  return (
    <div className="grid gap-3 rounded-md border p-4 md:grid-cols-[1fr_14rem_10rem_auto]">
      <Field id={`${base}-operation`} label={`Operação ${index + 1}`} error={operationError}>
        <Select {...fieldA11y(`${base}-operation`, operationError)} {...operationRegistration}>
          <option value="">Selecione…</option>
          {options.operations.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} (
              {item.billingType === "TIME"
                ? `por tempo, ${formatDecimalPtBR(item.defaultMinutes, 0)} min`
                : `valor fixo, ${formatBRL(item.fixedPrice)}`}
              )
            </option>
          ))}
        </Select>
      </Field>
      <Field id={`${base}-scope`} label="Quando acontece" error={scopeError}>
        <Select {...fieldA11y(`${base}-scope`, scopeError)} {...form.register(`${base}.scope`)}>
          {Object.entries(SCOPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      {operation?.billingType === "FIXED" ? (
        <div className="grid content-end gap-1.5 text-sm">
          <span className="text-xs text-muted-foreground">Valor</span>
          <span className="flex h-9 items-center tabular-nums">
            {formatBRL(operation.fixedPrice)}
          </span>
        </div>
      ) : (
        <Field id={`${base}-minutes`} label="Minutos da operação" error={minutesError}>
          <Input
            inputMode="decimal"
            placeholder={operation ? formatDecimalPtBR(operation.defaultMinutes, 0) : "padrão"}
            disabled={!operation}
            {...fieldA11y(`${base}-minutes`, minutesError)}
            {...form.register(`${base}.minutes`)}
          />
        </Field>
      )}
      <RemoveButton onRemove={onRemove} label={`Remover operação ${index + 1}`} />
    </div>
  );
}

export function ExtraLine({ index, form, options, onRemove }: LineProps) {
  const base = `extras.${index}` as const;
  const extraId = useWatch({ control: form.control, name: `${base}.extraItemId` });
  const item = options.extras.find((candidate) => candidate.id === extraId);
  const itemError = errorAt(form, `${base}.extraItemId`);
  const quantityError = errorAt(form, `${base}.quantity`);
  const scopeError = errorAt(form, `${base}.scope`);

  return (
    <div className="grid gap-3 rounded-md border p-4 md:grid-cols-[1fr_8rem_12rem_auto]">
      <Field id={`${base}-item`} label={`Item ${index + 1}`} error={itemError}>
        <Select {...fieldA11y(`${base}-item`, itemError)} {...form.register(`${base}.extraItemId`)}>
          <option value="">Selecione…</option>
          {options.extras.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {candidate.name} ({formatBRL(candidate.unitPrice)} / {candidate.unitLabel})
            </option>
          ))}
        </Select>
      </Field>
      <Field
        id={`${base}-quantity`}
        label={item ? `Quantidade (${item.unitLabel})` : "Quantidade"}
        error={quantityError}
      >
        <Input
          inputMode="decimal"
          placeholder="1"
          {...fieldA11y(`${base}-quantity`, quantityError)}
          {...form.register(`${base}.quantity`)}
        />
      </Field>
      <Field id={`${base}-scope`} label="Quando entra" error={scopeError}>
        <Select {...fieldA11y(`${base}-scope`, scopeError)} {...form.register(`${base}.scope`)}>
          {Object.entries(EXTRA_SCOPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <RemoveButton onRemove={onRemove} label={`Remover item ${index + 1}`} />
    </div>
  );
}
