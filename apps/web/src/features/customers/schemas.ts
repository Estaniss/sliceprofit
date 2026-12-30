import { z } from "zod";
import { optionalText } from "@/lib/validation/decimal";
import { catalogNameSchema } from "@/lib/validation/names";

const optionalEmail = z
  .string()
  .trim()
  .max(254, "E-mail: use no máximo 254 caracteres.")
  .optional()
  .transform((value) => (value ? value : null))
  .refine(
    (value) => value === null || z.email().safeParse(value).success,
    "Informe um e-mail válido.",
  );

/** Cliente de orçamentos (dados de contato; sem documentos pessoais). */
export const customerSchema = z.object({
  name: catalogNameSchema,
  email: optionalEmail,
  phone: optionalText(40, "Telefone"),
  notes: optionalText(1000, "Observações"),
});

export type CustomerInput = z.input<typeof customerSchema>;
export type CustomerData = z.output<typeof customerSchema>;
