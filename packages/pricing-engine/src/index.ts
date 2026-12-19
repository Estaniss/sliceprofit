/**
 * Motor de precificação do SliceProfit. Puro e determinístico: sem React, Next.js, Prisma,
 * Supabase ou qualquer infraestrutura (regra aplicada pelo ESLint).
 */

/**
 * Versão do motor, gravada em cada orçamento salvo (snapshot).
 * Incrementar a cada mudança de regra de cálculo. 0.1.0 = custo por grama; 0.2.0 = total mensal das despesas indiretas;
 * as demais fórmulas entram na Fase 4.
 */
export const ENGINE_VERSION = "0.2.0";

export { D, type DecimalInstance, type DecimalValue } from "./decimal";
export { PricingInputError } from "./errors";
export { materialCostPerGram, weightInGrams, type WeightUnit } from "./formulas/material";
export { monthlyOverheadTotal } from "./formulas/overhead";
