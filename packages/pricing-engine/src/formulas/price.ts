import { D, type DecimalInstance } from "../decimal";

export type SalesRates = {
  profitMarginPct: DecimalInstance;
  taxPct: DecimalInstance;
  marketplaceFeePct: DecimalInstance;
  paymentFeePct: DecimalInstance;
};

const pct = (value: DecimalInstance) => value.div(100);

/** Fração do preço que vai embora em impostos e taxas variáveis (sem a margem). */
export function variableDeductionRate(rates: SalesRates): DecimalInstance {
  return pct(rates.taxPct).plus(pct(rates.marketplaceFeePct)).plus(pct(rates.paymentFeePct));
}

/**
 * Preço = (custo total + taxa fixa) / (1 − margem − impostos − taxas variáveis).
 * Com `includeMargin = false` é o preço mínimo (margem zero, preservando impostos e taxas).
 */
export function priceBeforeRounding(
  totalCost: DecimalInstance,
  fixedFee: DecimalInstance,
  rates: SalesRates,
  includeMargin: boolean,
): DecimalInstance {
  const deductions = variableDeductionRate(rates);
  const divisor = new D(1).minus(deductions).minus(includeMargin ? pct(rates.profitMarginPct) : 0);
  if (divisor.lte(0)) {
    throw new Error("divisor do preço não positivo (a validação de entrada deveria impedir)");
  }
  return totalCost.plus(fixedFee).div(divisor);
}
