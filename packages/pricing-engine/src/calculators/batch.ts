import { PricingInputError } from "../errors";
import type { BatchScenario } from "../types";
import type { PricingInput } from "../validators/input";
import { calculatePrice } from "./price";

const MAX_SCENARIOS = 12;

/**
 * Recalcula o MESMO trabalho para várias quantidades. Nada é "descontado": consumo, tempo de
 * máquina, mão de obra por unidade e extras por unidade crescem linearmente, e só os custos do
 * pedido (preparação, extras do pedido, taxa fixa) são diluídos. O preço de cada cenário vem do
 * cálculo completo, nunca de um desconto aplicado sobre outro.
 */
export function simulateBatches(
  input: PricingInput,
  quantities: readonly number[],
): BatchScenario[] {
  if (quantities.length === 0 || quantities.length > MAX_SCENARIOS) {
    throw new PricingInputError(`quantidades: informe de 1 a ${MAX_SCENARIOS} valores.`);
  }
  if (new Set(quantities).size !== quantities.length) {
    throw new PricingInputError("quantidades: não repita valores.");
  }
  return quantities.map((quantity) => ({
    quantity,
    result: calculatePrice({ ...input, quantity }),
  }));
}
