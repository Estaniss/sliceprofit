import { D, type DecimalInstance, type DecimalValue } from "../decimal";
import { PricingInputError } from "../errors";

/**
 * Total mensal das despesas indiretas (aluguel, internet, software...). É a única fonte do
 * "despesas fixas mensais" usada no rateio por hora produtiva: o perfil de precificação não
 * guarda esse valor, para a mesma despesa não ser contada duas vezes.
 */
export function monthlyOverheadTotal(monthlyAmounts: readonly DecimalValue[]): DecimalInstance {
  let total = new D(0);
  for (const amount of monthlyAmounts) {
    let value: DecimalInstance;
    try {
      value = new D(amount);
      if (!value.isFinite()) throw new Error("não finito");
    } catch {
      throw new PricingInputError("despesa mensal: valor numérico inválido.");
    }
    if (value.lt(0)) throw new PricingInputError("despesa mensal: não pode ser negativa.");
    total = total.plus(value);
  }
  return total;
}

/**
 * Rateio por hora produtiva: despesas fixas mensais / horas produtivas por mês.
 * Quem usa multiplica pelas horas de máquina alocadas ao trabalho.
 */
export function overheadRatePerHour(
  monthlyFixedExpenses: DecimalInstance,
  productiveHoursPerMonth: DecimalInstance,
): DecimalInstance {
  if (productiveHoursPerMonth.lte(0)) {
    throw new PricingInputError("horas produtivas por mês: deve ser maior que zero.");
  }
  return monthlyFixedExpenses.div(productiveHoursPerMonth);
}
