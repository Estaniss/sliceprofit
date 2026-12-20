import { D, type DecimalInstance, type DecimalValue } from "../decimal";
import { PricingInputError } from "../errors";
import { roundMoney, roundPercent, toMoney, toPercent } from "../rounding";
import type { PriceEvaluation, PricingResult } from "../types";

export type EvaluationContext = {
  quantity: number;
  totalCost: DecimalInstance;
  fixedFee: DecimalInstance;
  taxPct: DecimalInstance;
  marketplaceFeePct: DecimalInstance;
  paymentFeePct: DecimalInstance;
  minimumUnitPrice: DecimalInstance;
};

/**
 * Lucro e margem reais para um preço unitário informado (já em centavos).
 * Impostos e taxas incidem sobre o faturamento; a taxa fixa é uma vez por pedido.
 */
export function evaluateUnitPrice(
  context: EvaluationContext,
  unitPrice: DecimalInstance,
): PriceEvaluation {
  const revenue = unitPrice.times(context.quantity);
  const taxes = roundMoney(revenue.times(context.taxPct).div(100));
  const marketplaceFee = roundMoney(revenue.times(context.marketplaceFeePct).div(100));
  const paymentFee = roundMoney(revenue.times(context.paymentFeePct).div(100));
  const profit = revenue
    .minus(taxes)
    .minus(marketplaceFee)
    .minus(paymentFee)
    .minus(context.fixedFee)
    .minus(context.totalCost);
  const margin = revenue.gt(0) ? roundPercent(profit.div(revenue).times(100)) : new D(0);

  return {
    unitPrice: toMoney(unitPrice),
    totalPrice: toMoney(revenue),
    deductions: {
      taxes: toMoney(taxes),
      marketplaceFee: toMoney(marketplaceFee),
      paymentFee: toMoney(paymentFee),
      fixedFee: toMoney(context.fixedFee),
    },
    profit: toMoney(profit),
    effectiveMarginPct: toPercent(margin),
    belowMinimum: unitPrice.lt(context.minimumUnitPrice),
  };
}

export function contextFromResult(result: PricingResult): EvaluationContext {
  return {
    quantity: result.quantity,
    totalCost: new D(result.totalCost),
    fixedFee: new D(result.pricing.fixedFee),
    taxPct: new D(result.pricing.taxPct),
    marketplaceFeePct: new D(result.pricing.marketplaceFeePct),
    paymentFeePct: new D(result.pricing.paymentFeePct),
    minimumUnitPrice: new D(result.minimum.unitPrice),
  };
}

/**
 * Reavalia um resultado para OUTRO preço unitário (ex.: o preço final negociado), sem precisar
 * da entrada original. O preço é usado em centavos exatos.
 */
export function evaluatePrice(result: PricingResult, unitPrice: DecimalValue): PriceEvaluation {
  let price: DecimalInstance;
  try {
    price = new D(unitPrice);
    if (!price.isFinite() || price.lt(0) || price.decimalPlaces() > 2)
      throw new Error("preço inválido");
  } catch {
    throw new PricingInputError(
      "preço unitário: informe um valor não negativo com até 2 casas decimais.",
    );
  }
  return evaluateUnitPrice(contextFromResult(result), price);
}
