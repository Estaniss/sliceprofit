import { z } from "zod";
import {
  decimalString,
  optionalDecimalString,
  optionalText,
  positiveInt,
} from "@/lib/validation/decimal";

export const CALCULATION_SCOPES = ["UNIT", "JOB", "ATTEMPT"] as const;
export const EXTRA_SCOPES = ["UNIT", "JOB"] as const;
export const DISCOUNT_TYPES = ["PERCENT", "AMOUNT"] as const;

const recordId = (message: string) => z.uuid({ error: message });

/**
 * Pedido de cálculo. Só IDs e quantidades: preços, taxas e parâmetros vêm do banco, no servidor,
 * dentro da organização do usuário. Qualquer outro campo enviado (ex.: um preço) é descartado.
 */
export const calculationRequestSchema = z.object({
  partName: optionalText(120, "Nome da peça"),
  quantity: positiveInt("Quantidade", 100_000),
  printerId: recordId("Escolha a impressora."),
  /** Tempo de impressão de UMA unidade. */
  printTime: z
    .object({
      hours: z
        .number({ error: "Horas: informe um número inteiro." })
        .int("Horas: informe um número inteiro.")
        .min(0, "Horas: não pode ser negativo.")
        .max(9999, "Horas: valor muito alto."),
      minutes: z
        .number({ error: "Minutos: informe um número inteiro." })
        .int("Minutos: informe um número inteiro.")
        .min(0, "Minutos: não pode ser negativo.")
        .max(59, "Minutos: use de 0 a 59."),
    })
    .superRefine((time, ctx) => {
      if (time.hours + time.minutes === 0) {
        ctx.addIssue({ code: "custom", path: ["hours"], message: "Informe o tempo de impressão." });
      }
    }),
  materials: z
    .array(
      z.object({
        materialId: recordId("Escolha o material."),
        /** Consumo TOTAL por unidade: inclui suportes, brim, raft e purga. */
        grams: decimalString({
          label: "Consumo (g)",
          integerDigits: 7,
          scale: 3,
          min: "0",
          minExclusive: true,
        }),
        wasteIncludedInConsumption: z.boolean().default(false),
      }),
    )
    .min(1, "Adicione ao menos um material.")
    .max(20, "Use no máximo 20 materiais."),
  operations: z
    .array(
      z.object({
        operationId: recordId("Escolha a operação."),
        scope: z
          .enum(CALCULATION_SCOPES, { error: "Escolha quando a operação acontece." })
          .default("UNIT"),
        /** Só para operações por tempo; vazio usa o tempo padrão do cadastro. */
        minutes: optionalDecimalString({
          label: "Minutos",
          integerDigits: 6,
          scale: 2,
          min: "0",
          minExclusive: true,
        }),
      }),
    )
    .max(30, "Use no máximo 30 operações.")
    .default([]),
  extras: z
    .array(
      z.object({
        extraItemId: recordId("Escolha o item."),
        scope: z
          .enum(EXTRA_SCOPES, { error: "Escolha se é por unidade ou do pedido." })
          .default("UNIT"),
        quantity: decimalString({
          label: "Quantidade",
          integerDigits: 6,
          scale: 3,
          min: "0",
          minExclusive: true,
        }),
      }),
    )
    .max(30, "Use no máximo 30 itens extras.")
    .default([]),
  profileId: recordId("Escolha o perfil de precificação."),
  /** Quantidades extras para simular (cada uma é um cálculo completo). */
  batchQuantities: z
    .array(positiveInt("Quantidade do lote", 100_000))
    .max(12, "Simule no máximo 12 quantidades.")
    .refine((values) => new Set(values).size === values.length, "Não repita quantidades.")
    .default([]),
  discount: z
    .object({
      type: z.enum(DISCOUNT_TYPES, { error: "Escolha o tipo de desconto." }),
      value: decimalString({ label: "Desconto", integerDigits: 10, scale: 2, min: "0" }),
    })
    .optional(),
});

export type CalculationRequestInput = z.input<typeof calculationRequestSchema>;
export type CalculationRequest = z.output<typeof calculationRequestSchema>;
