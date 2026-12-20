import { D, type DecimalInstance, type DecimalValue } from "./decimal";

/**
 * Regras de arredondamento do motor, em UM lugar. Os cálculos internos usam precisão alta e só
 * arredondam nestes pontos:
 *  - custos: centavos, meio para cima (cada linha exibida);
 *  - preços: centavos PARA CIMA (o preço nunca fica abaixo do necessário para a margem);
 *  - taxas por dentro (impostos, marketplace, pagamento): centavos, meio para cima;
 *  - taxas por hora e por grama (informativas): 6 casas, meio para cima.
 */
export const roundMoney = (value: DecimalValue): DecimalInstance =>
  new D(value).toDecimalPlaces(2, D.ROUND_HALF_UP);

export const roundPriceUp = (value: DecimalValue): DecimalInstance =>
  new D(value).toDecimalPlaces(2, D.ROUND_CEIL);

export const roundRate = (value: DecimalValue): DecimalInstance =>
  new D(value).toDecimalPlaces(6, D.ROUND_HALF_UP);

export const roundPercent = (value: DecimalValue): DecimalInstance =>
  new D(value).toDecimalPlaces(2, D.ROUND_HALF_UP);

/** Texto com 2 casas; nunca "-0.00" (o decimal.js preserva o zero negativo). */
export const toMoney = (value: DecimalInstance): string =>
  value.isZero() ? "0.00" : value.toFixed(2);
export const toPercent = toMoney;
