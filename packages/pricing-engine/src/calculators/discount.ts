import { D } from "../decimal";
import { PricingInputError } from "../errors";
import { roundPriceUp } from "../rounding";
import type { Discount, DiscountResult, PricingResult } from "../types";
import { contextFromResult, evaluateUnitPrice } from "./evaluate";

const PLAIN_DECIMAL = /^\d+(\.\d+)?$/;

/**
 * Aplica um desconto ao preço SUGERIDO. Um desconto nunca leva o preço abaixo do mínimo calculado:
 * se isso aconteceria, o preço final é o mínimo e `clamped` é verdadeiro.
 * O preço pedido é arredondado para CIMA em centavos (nunca se dá mais desconto que o pedido).
 */
export function applyDiscount(result: PricingResult, discount: Discount): DiscountResult {
  if (!PLAIN_DECIMAL.test(discount.value)) {
    throw new PricingInputError("desconto: informe um valor decimal em texto.");
  }
  const value = new D(discount.value);
  const suggested = new D(result.suggested.unitPrice);

  let requested;
  if (discount.type === "PERCENT") {
    if (value.gt(100))
      throw new PricingInputError("desconto: o percentual não pode passar de 100%.");
    requested = roundPriceUp(suggested.times(new D(100).minus(value)).div(100));
  } else {
    if (value.gt(suggested))
      throw new PricingInputError("desconto: o valor não pode passar do preço.");
    requested = suggested.minus(value);
  }

  const context = contextFromResult(result);
  const clamped = requested.lt(context.minimumUnitPrice);
  const finalUnitPrice = clamped ? context.minimumUnitPrice : requested;
  return {
    requestedUnitPrice: requested.toFixed(2),
    clamped,
    final: evaluateUnitPrice(context, finalUnitPrice),
  };
}
