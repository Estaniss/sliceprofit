import type { BatchScenario, DiscountResult, PricingResult } from "@sliceprofit/pricing-engine";
import type { FieldErrors } from "@/lib/action-result";

export type CalculationData = {
  /** Nomes usados no cálculo (para exibir no resultado). */
  context: {
    partName: string | null;
    printerName: string;
    profileName: string;
    /** Soma das despesas indiretas ativas usada no rateio. */
    monthlyFixedExpenses: string;
  };
  result: PricingResult;
  /** Um cálculo completo por quantidade pedida em `batchQuantities`. */
  batches: BatchScenario[];
  /** Presente quando o pedido trouxe um desconto. */
  discount: DiscountResult | null;
};

export type CalculationActionResult =
  { ok: true; data: CalculationData } | { ok: false; error?: string; fieldErrors?: FieldErrors };

/** Opções que a página entrega ao formulário (só o necessário para escolher e resumir). */
export type CalculatorOptions = {
  printers: { id: string; name: string; technology: "FDM" | "SLA" | "MSLA" }[];
  materials: {
    id: string;
    name: string;
    type: "PLA" | "PLA_PLUS" | "PETG" | "ABS" | "ASA" | "TPU" | "CUSTOM";
    costPerGram: string;
  }[];
  operations: {
    id: string;
    name: string;
    kind: string;
    billingType: "TIME" | "FIXED";
    defaultMinutes: string | null;
    fixedPrice: string | null;
  }[];
  extras: { id: string; name: string; unitLabel: string; unitPrice: string }[];
  profiles: {
    id: string;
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
  }[];
  /** Soma das despesas indiretas ativas ("800.00"). */
  monthlyFixedExpenses: string;
};
