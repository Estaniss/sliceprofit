import { z } from "zod";
import { decimalString, optionalDecimalString } from "@/lib/validation/decimal";
import { catalogNameSchema } from "@/lib/validation/names";

export const EXTRA_ITEM_CATEGORIES = [
  "SCREW",
  "NUT",
  "MAGNET",
  "INSERT",
  "GLUE",
  "PAINT",
  "SANDPAPER",
  "PACKAGING",
  "OTHER",
] as const;

export const LABOR_OPERATION_KINDS = [
  "PREPARATION",
  "SUPPORT_REMOVAL",
  "SANDING",
  "PAINTING",
  "GLUING",
  "ASSEMBLY",
  "FINISHING",
  "PACKAGING",
  "OTHER",
] as const;

export const BILLING_TYPES = ["TIME", "FIXED"] as const;

export const extraItemSchema = z.object({
  name: catalogNameSchema,
  category: z.enum(EXTRA_ITEM_CATEGORIES, { error: "Escolha a categoria." }),
  unitLabel: z
    .string()
    .trim()
    .min(1, "Informe a unidade (ex.: un, ml).")
    .max(20, "Use no máximo 20 caracteres.")
    .default("un"),
  unitPrice: decimalString({ label: "Preço unitário", integerDigits: 8, scale: 4, min: "0" }),
});

export const laborOperationSchema = z
  .object({
    name: catalogNameSchema,
    kind: z.enum(LABOR_OPERATION_KINDS, { error: "Escolha o tipo de operação." }),
    billingType: z.enum(BILLING_TYPES, { error: "Escolha a forma de cobrança." }),
    defaultMinutes: optionalDecimalString({
      label: "Tempo padrão (min)",
      integerDigits: 6,
      scale: 2,
      min: "0",
      minExclusive: true,
    }),
    fixedPrice: optionalDecimalString({
      label: "Valor fixo",
      integerDigits: 10,
      scale: 2,
      min: "0",
    }),
  })
  .superRefine((value, ctx) => {
    if (value.billingType === "TIME") {
      if (value.defaultMinutes === null) {
        ctx.addIssue({
          code: "custom",
          path: ["defaultMinutes"],
          message: "Informe o tempo padrão (min).",
        });
      }
      if (value.fixedPrice !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["fixedPrice"],
          message: "Operação por tempo não tem valor fixo.",
        });
      }
    } else {
      if (value.fixedPrice === null) {
        ctx.addIssue({ code: "custom", path: ["fixedPrice"], message: "Informe o valor fixo." });
      }
      if (value.defaultMinutes !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["defaultMinutes"],
          message: "Operação de valor fixo não tem tempo.",
        });
      }
    }
  });

export type ExtraItemInput = z.input<typeof extraItemSchema>;
export type ExtraItemData = z.output<typeof extraItemSchema>;
export type LaborOperationInput = z.input<typeof laborOperationSchema>;
export type LaborOperationData = z.output<typeof laborOperationSchema>;
