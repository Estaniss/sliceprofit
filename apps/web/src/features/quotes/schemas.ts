import { z } from "zod";
import { optionalDecimalString, optionalText } from "@/lib/validation/decimal";

export const QUOTE_STATUSES = ["DRAFT", "SENT", "APPROVED", "REJECTED"] as const;
export type QuoteStatusValue = (typeof QUOTE_STATUSES)[number];
export const quoteStatusSchema = z.enum(QUOTE_STATUSES, { error: "Status inválido." });

/**
 * Mudanças de status permitidas. Um orçamento decidido (aprovado/rejeitado) pode ser reaberto como
 * enviado; voltar a rascunho só vale a partir de "enviado".
 */
export const QUOTE_TRANSITIONS: Record<QuoteStatusValue, readonly QuoteStatusValue[]> = {
  DRAFT: ["SENT"],
  SENT: ["APPROVED", "REJECTED", "DRAFT"],
  APPROVED: ["SENT"],
  REJECTED: ["SENT"],
};

const optionalId = z
  .union([z.uuid("Escolha um cliente válido."), z.literal("")])
  .nullish()
  .transform((value) => value || null);

/** Salvar um orçamento: o cálculo (IDs e quantidades) mais os dados comerciais. */
export const saveQuoteSchema = z.object({
  /** Validado pelo serviço da calculadora (mesmo schema do botão Calcular). */
  calculation: z.unknown(),
  title: optionalText(160, "Título"),
  customerId: optionalId,
  /** Vazio = usa o preço sugerido. Nunca pode ficar abaixo do mínimo. */
  finalUnitPrice: optionalDecimalString({
    label: "Preço final",
    integerDigits: 10,
    scale: 2,
    min: "0",
  }),
  notes: optionalText(1000, "Observações"),
});

export const updateQuoteSchema = z.object({
  title: optionalText(160, "Título"),
  customerId: optionalId,
});

export type SaveQuoteInput = z.input<typeof saveQuoteSchema>;
