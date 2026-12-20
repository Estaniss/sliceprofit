import { z } from "zod";
import { D } from "../decimal";
import { PricingInputError, UnsupportedTechnologyError } from "../errors";

type Bounds = { min?: string; minExclusive?: boolean; max?: string; maxExclusive?: boolean };
const DECIMAL_PATTERN = /^\d+(\.\d+)?$/;

/** Decimal em TEXTO ("12.50"). Números JS não são aceitos: dinheiro não passa por ponto flutuante. */
function decimal(label: string, bounds: Bounds = {}) {
  return z
    .string({ error: `${label}: informe um valor decimal em texto (ex.: "12.50").` })
    .trim()
    .superRefine((value, ctx) => {
      if (!DECIMAL_PATTERN.test(value)) {
        ctx.addIssue({ code: "custom", message: `${label}: valor numérico inválido.` });
        return;
      }
      const n = new D(value);
      const { min, minExclusive, max, maxExclusive } = bounds;
      if (min !== undefined && (minExclusive ? n.lte(min) : n.lt(min))) {
        ctx.addIssue({
          code: "custom",
          message: minExclusive
            ? `${label}: deve ser maior que ${min}.`
            : `${label}: não pode ser menor que ${min}.`,
        });
      }
      if (max !== undefined && (maxExclusive ? n.gte(max) : n.gt(max))) {
        ctx.addIssue({
          code: "custom",
          message: maxExclusive
            ? `${label}: deve ser menor que ${max}.`
            : `${label}: não pode ser maior que ${max}.`,
        });
      }
    })
    .transform((value) => new D(value));
}

const label = (what: string) =>
  z
    .string({ error: `${what}: informe um nome.` })
    .trim()
    .min(1, `${what}: informe um nome.`)
    .max(120);

const percent = (name: string) => decimal(name, { min: "0", max: "100", maxExclusive: true });

const materialLineSchema = z.object({
  label: label("material"),
  /** Consumo TOTAL por unidade (inclui suportes, brim, raft e purga quando houver). */
  grams: decimal("consumo (g)", { min: "0", minExclusive: true }),
  purchasePrice: decimal("preço de compra", { min: "0" }),
  netWeight: decimal("peso líquido", { min: "0", minExclusive: true }),
  weightUnit: z.enum(["G", "KG"], { error: "unidade de peso: use G ou KG." }),
  wasteRatePct: percent("desperdício (%)").prefault("0"),
  /** Se a perda já está dentro de `grams`, o desperdício do cadastro NÃO é aplicado de novo. */
  wasteIncludedInConsumption: z.boolean().prefault(false),
});

const laborScope = z.enum(["JOB", "ATTEMPT", "UNIT"], {
  error: "escopo: use JOB, ATTEMPT ou UNIT.",
});

const laborLineSchema = z.discriminatedUnion("billing", [
  z.object({
    label: label("operação"),
    scope: laborScope.prefault("UNIT"),
    billing: z.literal("TIME"),
    minutes: decimal("minutos", { min: "0", minExclusive: true }),
  }),
  z.object({
    label: label("operação"),
    scope: laborScope.prefault("UNIT"),
    billing: z.literal("FIXED"),
    amount: decimal("valor fixo", { min: "0" }),
  }),
]);

const extraLineSchema = z.object({
  label: label("extra"),
  scope: z.enum(["JOB", "UNIT"], { error: "escopo: use JOB ou UNIT." }).prefault("UNIT"),
  quantity: decimal("quantidade", { min: "0", minExclusive: true }),
  unitPrice: decimal("preço unitário", { min: "0" }),
});

const printerSchema = z
  .object({
    technology: z.enum(["FDM", "SLA", "MSLA"], { error: "tecnologia: use FDM, SLA ou MSLA." }),
    purchasePrice: decimal("valor de compra", { min: "0" }),
    lifespanHours: decimal("vida útil (h)", { min: "0", minExclusive: true }),
    averagePowerWatts: decimal("potência (W)", { min: "0" }),
    maintenanceCost: decimal("custo de manutenção", { min: "0" }).prefault("0"),
    maintenanceIntervalHours: decimal("intervalo de manutenção (h)", {
      min: "0",
      minExclusive: true,
    })
      .nullish()
      .transform((value) => value ?? null),
  })
  .superRefine((value, ctx) => {
    if (value.maintenanceCost.gt(0) && value.maintenanceIntervalHours === null) {
      ctx.addIssue({
        code: "custom",
        path: ["maintenanceIntervalHours"],
        message: "intervalo de manutenção: obrigatório quando há custo de manutenção.",
      });
    }
  });

const profileSchema = z
  .object({
    profitMarginPct: percent("margem de lucro (%)"),
    failureRatePct: percent("taxa de falha (%)").prefault("0"),
    laborHourlyRate: decimal("custo/hora de mão de obra", { min: "0" }),
    energyTariffKwh: decimal("tarifa de energia (kWh)", { min: "0" }),
    monthlyFixedExpenses: decimal("despesas fixas mensais", { min: "0" }),
    productiveHoursPerMonth: decimal("horas produtivas por mês", { min: "0", minExclusive: true }),
    taxPct: percent("impostos (%)").prefault("0"),
    marketplaceFeePct: percent("taxa de marketplace (%)").prefault("0"),
    paymentFeePct: percent("taxa de pagamento (%)").prefault("0"),
    fixedFeePerTransaction: decimal("taxa fixa por transação", { min: "0" }).prefault("0"),
  })
  .superRefine((value, ctx) => {
    const total = value.profitMarginPct
      .plus(value.taxPct)
      .plus(value.marketplaceFeePct)
      .plus(value.paymentFeePct);
    if (total.gte(100)) {
      ctx.addIssue({
        code: "custom",
        path: ["profitMarginPct"],
        message:
          "margem + impostos + taxa de marketplace + taxa de pagamento devem somar menos de 100%.",
      });
    }
  });

export const pricingInputSchema = z.object({
  quantity: z
    .number({ error: "quantidade: informe um número inteiro." })
    .int("quantidade: informe um número inteiro.")
    .min(1, "quantidade: mínimo 1.")
    .max(100_000, "quantidade: máximo 100000."),
  printer: printerSchema,
  /** Horas de impressão de UMA unidade (uma tentativa). */
  printTimeHours: decimal("tempo de impressão (h)", { min: "0", minExclusive: true, max: "10000" }),
  materials: z.array(materialLineSchema).min(1, "materiais: informe ao menos um.").max(20),
  labor: z.array(laborLineSchema).max(50).prefault([]),
  extras: z.array(extraLineSchema).max(50).prefault([]),
  profile: profileSchema,
});

export type PricingInput = z.input<typeof pricingInputSchema>;
export type ParsedPricingInput = z.output<typeof pricingInputSchema>;

/** Valida a entrada e a converte em Decimais. Nunca devolve dados parciais. */
export function parsePricingInput(raw: unknown): ParsedPricingInput {
  const result = pricingInputSchema.safeParse(raw);
  if (!result.success) {
    throw new PricingInputError(
      "Entrada de precificação inválida.",
      result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    );
  }
  if (result.data.printer.technology !== "FDM") {
    throw new UnsupportedTechnologyError(result.data.printer.technology);
  }
  return result.data;
}
