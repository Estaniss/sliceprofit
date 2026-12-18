/**
 * Motor de precificação do SliceProfit. Puro e determinístico: sem React, Next.js, Prisma,
 * Supabase ou qualquer infraestrutura (regra aplicada pelo ESLint).
 */

/**
 * Versão do motor, gravada em cada orçamento salvo (snapshot).
 * Incrementar a cada mudança de regra de cálculo. 0.1.0 = primeira fórmula (custo por grama);
 * as demais entram na Fase 4.
 */
export const ENGINE_VERSION = "0.1.0";

export { D, type DecimalInstance, type DecimalValue } from "./decimal";
export { PricingInputError } from "./errors";
export { materialCostPerGram, weightInGrams, type WeightUnit } from "./formulas/material";
