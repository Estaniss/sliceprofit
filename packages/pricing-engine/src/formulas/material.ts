import { D, type DecimalInstance, type DecimalValue } from "../decimal";
import { PricingInputError } from "../errors";

export type WeightUnit = "G" | "KG";

const GRAMS_PER_UNIT: Record<WeightUnit, number> = { G: 1, KG: 1000 };

function toDecimal(value: DecimalValue, field: string): DecimalInstance {
  try {
    const result = new D(value);
    if (!result.isFinite()) throw new Error("não finito");
    return result;
  } catch {
    throw new PricingInputError(`${field}: valor numérico inválido.`);
  }
}

/** Converte o peso líquido informado para gramas. */
export function weightInGrams(weight: DecimalValue, unit: WeightUnit): DecimalInstance {
  const value = toDecimal(weight, "peso");
  if (value.lte(0)) throw new PricingInputError("peso: deve ser maior que zero.");
  return value.times(GRAMS_PER_UNIT[unit]);
}

/**
 * Custo por grama = preço de compra / peso líquido em gramas.
 * Sem arredondamento: quem exibe decide as casas decimais; quem calcula usa o valor exato.
 */
export function materialCostPerGram(input: {
  purchasePrice: DecimalValue;
  netWeight: DecimalValue;
  unit: WeightUnit;
}): DecimalInstance {
  const price = toDecimal(input.purchasePrice, "preço de compra");
  if (price.lt(0)) throw new PricingInputError("preço de compra: não pode ser negativo.");
  return price.div(weightInGrams(input.netWeight, input.unit));
}
