import { D, type DecimalInstance } from "../decimal";

/**
 * Custo esperado das falhas: o custo de uma tentativa passa a ser custo / (1 − taxa).
 * Devolve só o ACRÉSCIMO (custo × taxa / (1 − taxa)), para aparecer como linha própria.
 * A taxa é uma fração (0,10 = 10%) estritamente menor que 1.
 */
export function failureAllowance(
  attemptCost: DecimalInstance,
  failureRate: DecimalInstance,
): DecimalInstance {
  return attemptCost.times(failureRate).div(new D(1).minus(failureRate));
}
