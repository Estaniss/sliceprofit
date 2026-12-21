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
