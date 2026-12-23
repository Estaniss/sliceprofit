"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  formatBRL,
  formatDecimalPtBR,
  isZeroDecimal,
  parseDecimalInput,
} from "@/lib/format/number";
import { cn } from "@/lib/utils";
import { COST_LABELS } from "../labels";
import type { CalculationData } from "../types";

type DiscountRequest = { type: "PERCENT" | "AMOUNT"; value: string };

type CalculatorResultProps = {
  data: CalculationData;
  /** O formulário foi alterado depois deste cálculo. */
  stale: boolean;
  discountPending: boolean;
  discountError?: string;
  /** `null` remove o desconto. */
  onDiscount: (discount: DiscountRequest | null) => void;
};

const percent = (value: string) => `${formatDecimalPtBR(value, 2)}%`;

function Figure({
  label,
  value,
  sub,
  hint,
  highlight,
}: {
  label: string;
  value: string;
  sub?: string;
  hint?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border p-4",
        highlight ? "border-primary/60 bg-primary/10" : "bg-card",
      )}
    >
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      {sub ? <p className="mt-1 text-xs text-muted-foreground tabular-nums">{sub}</p> : null}
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function CalculatorResult({
  data,
  stale,
  discountPending,
  discountError,
  onDiscount,
}: CalculatorResultProps) {
  const { result, context, batches, discount } = data;
  const many = result.quantity > 1;
  const [discountType, setDiscountType] = useState<DiscountRequest["type"]>("PERCENT");
  const [discountText, setDiscountText] = useState("");
  const [localError, setLocalError] = useState<string>();

  const applyDiscount = () => {
    const parsed = parseDecimalInput(discountText);
    if (!parsed.ok) return setLocalError(parsed.message);
    if (parsed.value === "") return setLocalError("Informe o valor do desconto.");
    setLocalError(undefined);
    onDiscount({ type: discountType, value: parsed.value });
  };

  const deductions = [
    ["Impostos", result.suggested.deductions.taxes],
    ["Taxa de marketplace", result.suggested.deductions.marketplaceFee],
    ["Taxa de pagamento", result.suggested.deductions.paymentFee],
    ["Taxa fixa por transação", result.suggested.deductions.fixedFee],
  ].filter(([, value]) => !isZeroDecimal(value));

  return (
    <section aria-labelledby="result-title" className="grid gap-6">
      <div>
        <h2 id="result-title" className="text-lg font-semibold">
          Resultado
        </h2>
        <p className="text-sm text-muted-foreground">
          {context.partName ?? "Peça sem nome"} · {context.printerName} · perfil{" "}
          {context.profileName} · {result.quantity} {result.quantity === 1 ? "unidade" : "unidades"}
        </p>
      </div>

      {stale ? (
        <Alert variant="success" role="status">
          Você alterou o formulário depois deste cálculo. Clique em <strong>Calcular</strong> para
          atualizar o resultado.
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Figure
          label="Custo de fabricação"
          value={formatBRL(result.totalCost)}
          sub={many ? `${formatBRL(result.unitCost)} por unidade` : undefined}
        />
        <Figure
          label="Preço mínimo"
          value={formatBRL(result.minimum.unitPrice)}
          sub={many ? `Total do pedido ${formatBRL(result.minimum.totalPrice)}` : undefined}
          hint="Lucro zero; impostos e taxas já cobertos."
        />
        <Figure
          highlight
          label="Preço sugerido"
          value={formatBRL(result.suggested.unitPrice)}
          sub={many ? `Total do pedido ${formatBRL(result.suggested.totalPrice)}` : undefined}
          hint={many ? "Por unidade." : undefined}
        />
        <Figure
          label="Lucro estimado"
          value={formatBRL(result.suggested.profit)}
          sub="No preço sugerido."
        />
        <Figure
          label="Margem efetiva"
          value={percent(result.suggested.effectiveMarginPct)}
          sub={`Alvo: ${percent(result.pricing.profitMarginPct)}`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <caption className="border-b px-4 py-3 text-left text-xs text-muted-foreground">
              Composição do custo {many ? "do pedido" : ""}
            </caption>
            <tbody className="divide-y">
              {COST_LABELS.filter(([key]) => !isZeroDecimal(result.costs[key])).map(
                ([key, label]) => (
                  <tr key={key}>
                    <th scope="row" className="px-4 py-2 text-left font-normal">
                      {label}
                    </th>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {formatBRL(result.costs[key])}
                    </td>
                  </tr>
                ),
              )}
              <tr className="font-medium">
                <th scope="row" className="px-4 py-2 text-left">
                  Custo total
                </th>
                <td className="px-4 py-2 text-right tabular-nums">{formatBRL(result.totalCost)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="grid content-start gap-6">
          {deductions.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <caption className="border-b px-4 py-3 text-left text-xs text-muted-foreground">
                  Impostos e taxas sobre o preço sugerido
                </caption>
                <tbody className="divide-y">
                  {deductions.map(([label, value]) => (
                    <tr key={label}>
                      <th scope="row" className="px-4 py-2 text-left font-normal">
                        {label}
                      </th>
                      <td className="px-4 py-2 text-right tabular-nums">{formatBRL(value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <caption className="border-b px-4 py-3 text-left text-xs text-muted-foreground">
                Materiais (por unidade)
              </caption>
              <tbody className="divide-y">
                {result.materials.map((material, index) => (
                  <tr key={`${material.label}-${index}`}>
                    <th scope="row" className="px-4 py-2 text-left font-normal">
                      {material.label}
                      <span className="block text-xs text-muted-foreground">
                        {formatDecimalPtBR(material.gramsPerUnit, 0)} g ×{" "}
                        {formatBRL(material.costPerGram)}/g
                        {material.wasteFactor !== "1"
                          ? ` × ${formatDecimalPtBR(material.wasteFactor, 0)}`
                          : ""}
                      </span>
                    </th>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {formatBRL(material.costPerUnit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <dt>Máquina</dt>
            <dd className="text-right tabular-nums">{formatBRL(result.rates.machinePerHour)}/h</dd>
            <dt>Despesas indiretas</dt>
            <dd className="text-right tabular-nums">
              {formatBRL(result.rates.overheadPerHour)}/h ({formatBRL(context.monthlyFixedExpenses)}
              /mês)
            </dd>
            <dt>Horas de impressão</dt>
            <dd className="text-right tabular-nums">
              {formatDecimalPtBR(result.hours.printTotal, 0)} h
            </dd>
            <dt>Horas esperadas com falhas</dt>
            <dd className="text-right tabular-nums">
              {formatDecimalPtBR(result.hours.expectedPrintTotal, 0)} h
            </dd>
          </dl>
        </div>
      </div>

      {batches.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <caption className="border-b px-4 py-3 text-left text-xs text-muted-foreground">
              Simulação por quantidade (cada linha é um cálculo completo)
            </caption>
            <thead className="border-b text-left text-xs text-muted-foreground">
              <tr>
                {[
                  "Quantidade",
                  "Custo total",
                  "Preço mínimo (un.)",
                  "Preço sugerido (un.)",
                  "Total do pedido",
                  "Lucro",
                  "Margem",
                ].map((header, index) => (
                  <th
                    key={header}
                    scope="col"
                    className={cn("px-4 py-3 font-medium", index > 0 && "text-right")}
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y tabular-nums">
              {batches.map(({ quantity, result: scenario }) => (
                <tr key={quantity}>
                  <th scope="row" className="px-4 py-2 text-left font-medium">
                    {formatDecimalPtBR(String(quantity))}
                  </th>
                  <td className="px-4 py-2 text-right">{formatBRL(scenario.totalCost)}</td>
                  <td className="px-4 py-2 text-right">{formatBRL(scenario.minimum.unitPrice)}</td>
                  <td className="px-4 py-2 text-right">
                    {formatBRL(scenario.suggested.unitPrice)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {formatBRL(scenario.suggested.totalPrice)}
                  </td>
                  <td className="px-4 py-2 text-right">{formatBRL(scenario.suggested.profit)}</td>
                  <td className="px-4 py-2 text-right">
                    {percent(scenario.suggested.effectiveMarginPct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="grid gap-3 rounded-lg border bg-card p-5">
        <h3 className="text-sm font-medium">Desconto</h3>
        <p className="text-xs text-muted-foreground">
          O desconto parte do preço sugerido e nunca leva o preço abaixo do mínimo (
          {formatBRL(result.minimum.unitPrice)}).
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1.5 text-sm">
            Tipo
            <Select
              aria-label="Tipo de desconto"
              value={discountType}
              onChange={(event) => setDiscountType(event.target.value as DiscountRequest["type"])}
              className="w-56"
            >
              <option value="PERCENT">Percentual (%)</option>
              <option value="AMOUNT">Valor por unidade (R$)</option>
            </Select>
          </label>
          <label className="grid gap-1.5 text-sm">
            Desconto
            <Input
              aria-label="Valor do desconto"
              inputMode="decimal"
              placeholder={discountType === "PERCENT" ? "10" : "5,00"}
              value={discountText}
              onChange={(event) => setDiscountText(event.target.value)}
              className="w-32"
            />
          </label>
          <Button
            type="button"
            variant="outline"
            onClick={applyDiscount}
            disabled={discountPending}
          >
            {discountPending ? "Aplicando…" : "Aplicar desconto"}
          </Button>
          {discount ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => onDiscount(null)}
              disabled={discountPending}
            >
              Remover desconto
            </Button>
          ) : null}
        </div>
        {localError || discountError ? <Alert>{localError ?? discountError}</Alert> : null}

        {discount ? (
          <div className="grid gap-2 text-sm">
            {discount.clamped ? (
              <Alert role="status">
                O desconto pedido levaria o preço a {formatBRL(discount.requestedUnitPrice)}, abaixo
                do mínimo. O preço foi limitado ao mínimo.
              </Alert>
            ) : null}
            <p>
              Preço final:{" "}
              <strong className="tabular-nums">{formatBRL(discount.final.unitPrice)}</strong>
              {many ? <> por unidade (pedido: {formatBRL(discount.final.totalPrice)})</> : null}.
              Lucro <strong className="tabular-nums">{formatBRL(discount.final.profit)}</strong>,
              margem{" "}
              <strong className="tabular-nums">{percent(discount.final.effectiveMarginPct)}</strong>
              .
            </p>
          </div>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground">
        Motor de precificação v{result.engineVersion}.
      </p>
    </section>
  );
}
