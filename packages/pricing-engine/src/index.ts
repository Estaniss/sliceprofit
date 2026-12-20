/**
 * Motor de precificação do SliceProfit. Puro e determinístico: sem React, Next.js, Prisma,
 * Supabase ou qualquer infraestrutura (regra aplicada pelo ESLint).
 */
export { ENGINE_VERSION } from "./version";
export { D, type DecimalInstance, type DecimalValue } from "./decimal";
export { PricingInputError, UnsupportedTechnologyError, type InputIssue } from "./errors";

export { calculatePrice } from "./calculators/price";
export { evaluatePrice } from "./calculators/evaluate";
export { applyDiscount } from "./calculators/discount";
export { simulateBatches } from "./calculators/batch";
export type { PricingInput } from "./validators/input";
export type * from "./types";

export { materialCostPerGram, weightInGrams, type WeightUnit } from "./formulas/material";
export { monthlyOverheadTotal, overheadRatePerHour } from "./formulas/overhead";
