import Decimal from "decimal.js";
import { z } from "zod";
import { decimalString } from "@/lib/validation/decimal";
import { catalogNameSchema } from "@/lib/validation/names";

const percent = (label: string) =>
  decimalString({ label, integerDigits: 3, scale: 2, min: "0", max: "100", maxExclusive: true });

/**
 * Perfil de precificação. As alíquotas são informadas pelo usuário (nada é presumido).
 * As despesas fixas mensais NÃO ficam aqui: vêm da soma das despesas indiretas ativas
 * (settings), para a mesma despesa não ser contada duas vezes.
 */
export const pricingProfileSchema = z
  .object({
    name: catalogNameSchema,
    profitMarginPct: percent("Margem de lucro (%)"),
    failureRatePct: percent("Taxa de falha (%)").default("0"),
    laborHourlyRate: decimalString({
      label: "Custo/hora de mão de obra",
      integerDigits: 10,
      scale: 2,
      min: "0",
    }),
    energyTariffKwh: decimalString({
      label: "Tarifa de energia (kWh)",
      integerDigits: 6,
      scale: 4,
      min: "0",
    }),
    productiveHoursPerMonth: decimalString({
      label: "Horas produtivas por mês",
      integerDigits: 3,
      scale: 2,
      min: "0",
      minExclusive: true,
      max: "744",
    }),
    taxPct: percent("Impostos (%)").default("0"),
    marketplaceFeePct: percent("Taxa de marketplace (%)").default("0"),
    paymentFeePct: percent("Taxa de pagamento (%)").default("0"),
    fixedFeePerTransaction: decimalString({
      label: "Taxa fixa por transação",
      integerDigits: 10,
      scale: 2,
      min: "0",
    }).default("0"),
  })
  .superRefine((value, ctx) => {
    const total = new Decimal(value.profitMarginPct)
      .plus(value.taxPct)
      .plus(value.marketplaceFeePct)
      .plus(value.paymentFeePct);
    if (total.gte(100)) {
      ctx.addIssue({
        code: "custom",
        path: ["profitMarginPct"],
        message:
          "Margem + impostos + taxa de marketplace + taxa de pagamento devem somar menos de 100%.",
      });
    }
  });

export type PricingProfileInput = z.input<typeof pricingProfileSchema>;
export type PricingProfileData = z.output<typeof pricingProfileSchema>;
