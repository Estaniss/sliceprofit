import { z } from "zod";
import { decimalString } from "@/lib/validation/decimal";
import { catalogNameSchema } from "@/lib/validation/names";

/** Despesa indireta recorrente (aluguel, internet, software...), valor mensal. */
export const overheadExpenseSchema = z.object({
  name: catalogNameSchema,
  monthlyAmount: decimalString({ label: "Valor mensal", integerDigits: 10, scale: 2, min: "0" }),
});

export type OverheadExpenseInput = z.input<typeof overheadExpenseSchema>;
export type OverheadExpenseData = z.output<typeof overheadExpenseSchema>;
