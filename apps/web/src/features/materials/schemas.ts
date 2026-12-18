import { z } from "zod";
import { decimalString, optionalDecimalString, optionalText } from "@/lib/validation/decimal";
import { catalogNameSchema } from "@/lib/validation/names";

export const MATERIAL_TYPES = ["PLA", "PLA_PLUS", "PETG", "ABS", "ASA", "TPU", "CUSTOM"] as const;
export const WEIGHT_UNITS = ["G", "KG"] as const;

export const materialSchema = z.object({
  name: catalogNameSchema,
  manufacturer: optionalText(120, "Fabricante"),
  type: z.enum(MATERIAL_TYPES, { error: "Escolha o tipo." }),
  color: optionalText(60, "Cor"),
  purchasePrice: decimalString({ label: "Preço de compra", integerDigits: 10, scale: 2, min: "0" }),
  netWeight: decimalString({
    label: "Peso líquido",
    integerDigits: 9,
    scale: 3,
    min: "0",
    minExclusive: true,
  }),
  weightUnit: z.enum(WEIGHT_UNITS, { error: "Escolha a unidade." }),
  density: optionalDecimalString({
    label: "Densidade (g/cm³)",
    integerDigits: 3,
    scale: 3,
    min: "0",
    minExclusive: true,
  }),
  wasteRatePct: decimalString({
    label: "Taxa de desperdício (%)",
    integerDigits: 3,
    scale: 2,
    min: "0",
    max: "100",
    maxExclusive: true,
  }).default("0"),
});

export type MaterialInput = z.input<typeof materialSchema>;
export type MaterialData = z.output<typeof materialSchema>;
