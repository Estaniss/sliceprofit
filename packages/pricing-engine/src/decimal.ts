import Decimal from "decimal.js";

/**
 * Construtor Decimal próprio do motor (não altera a configuração global do decimal.js).
 * Precisão alta e arredondamento "meio para cima"; o arredondamento monetário de resultados
 * (centavos) será definido de forma centralizada na Fase 4.
 */
export const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export type DecimalValue = Decimal.Value;
export type DecimalInstance = InstanceType<typeof D>;
