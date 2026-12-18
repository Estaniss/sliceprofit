import { describe, expect, it } from "vitest";
import { laborOperationSchema, extraItemSchema } from "./extras/schemas";
import { materialSchema } from "./materials/schemas";
import { pricingProfileSchema } from "./pricing/schemas";
import { printerSchema } from "./printers/schemas";
import { overheadExpenseSchema } from "./settings/schemas";

const printer = {
  name: "Ender 3",
  technology: "FDM",
  purchasePrice: "1800.00",
  lifespanHours: 5000,
  averagePowerWatts: "150",
} as const;

const profile = {
  name: "Venda direta",
  profitMarginPct: "40",
  laborHourlyRate: "30",
  energyTariffKwh: "0.95",
  productiveHoursPerMonth: "160",
};

function messages(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  return result.error?.issues.map((i) => `${String(i.path[0])}: ${i.message}`) ?? [];
}

describe("printerSchema", () => {
  it("aplica padrões e normaliza opcionais", () => {
    expect(printerSchema.parse({ ...printer, manufacturer: " " })).toMatchObject({
      manufacturer: null,
      model: null,
      maintenanceCost: "0",
      maintenanceIntervalHours: null,
    });
  });

  it("custo de manutenção exige intervalo", () => {
    const result = printerSchema.safeParse({ ...printer, maintenanceCost: "100" });
    expect(messages(result)).toEqual([expect.stringContaining("maintenanceIntervalHours")]);
    expect(
      printerSchema.safeParse({ ...printer, maintenanceCost: "100", maintenanceIntervalHours: 500 })
        .success,
    ).toBe(true);
  });

  it.each([
    ["nome vazio", { name: " " }],
    ["tecnologia desconhecida", { technology: "DLP" }],
    ["potência zero", { averagePowerWatts: "0" }],
    ["vida útil 0", { lifespanHours: 0 }],
    ["vida útil decimal", { lifespanHours: 10.5 }],
    ["preço negativo", { purchasePrice: "-1" }],
  ])("rejeita %s", (_label, override) => {
    expect(printerSchema.safeParse({ ...printer, ...override }).success).toBe(false);
  });

  it("aceita SLA e MSLA no cadastro", () => {
    expect(printerSchema.safeParse({ ...printer, technology: "SLA" }).success).toBe(true);
    expect(printerSchema.safeParse({ ...printer, technology: "MSLA" }).success).toBe(true);
  });
});

describe("materialSchema", () => {
  const material = {
    name: "PLA",
    type: "PLA",
    purchasePrice: "89.90",
    netWeight: "1",
    weightUnit: "KG",
  };

  it("válido com desperdício padrão 0", () => {
    expect(materialSchema.parse(material)).toMatchObject({
      wasteRatePct: "0",
      density: null,
      color: null,
    });
  });

  it.each([
    ["peso zero", { netWeight: "0" }],
    ["desperdício 100%", { wasteRatePct: "100" }],
    ["unidade inválida", { weightUnit: "LB" }],
    ["tipo inválido", { type: "NYLON" }],
    ["densidade zero", { density: "0" }],
  ])("rejeita %s", (_label, override) => {
    expect(materialSchema.safeParse({ ...material, ...override }).success).toBe(false);
  });
});

describe("extras e operações", () => {
  it("item extra: unidade padrão e preço com 4 casas", () => {
    expect(
      extraItemSchema.parse({ name: "Parafuso", category: "SCREW", unitPrice: "0.1234" }).unitLabel,
    ).toBe("un");
    expect(
      extraItemSchema.safeParse({ name: "x", category: "SCREW", unitPrice: "0.12345" }).success,
    ).toBe(false);
  });

  it("operação por tempo exige minutos e não aceita valor fixo", () => {
    const base = { name: "Lixar", kind: "SANDING", billingType: "TIME" } as const;
    expect(laborOperationSchema.safeParse({ ...base, defaultMinutes: "15" }).success).toBe(true);
    expect(messages(laborOperationSchema.safeParse(base))).toEqual([
      expect.stringContaining("defaultMinutes"),
    ]);
    expect(
      laborOperationSchema.safeParse({ ...base, defaultMinutes: "15", fixedPrice: "5" }).success,
    ).toBe(false);
  });

  it("operação de valor fixo exige valor e não aceita tempo", () => {
    const base = { name: "Embalar", kind: "PACKAGING", billingType: "FIXED" } as const;
    expect(laborOperationSchema.safeParse({ ...base, fixedPrice: "0" }).success).toBe(true);
    expect(laborOperationSchema.safeParse(base).success).toBe(false);
    expect(
      laborOperationSchema.safeParse({ ...base, fixedPrice: "5", defaultMinutes: "3" }).success,
    ).toBe(false);
  });
});

describe("pricingProfileSchema", () => {
  it("padrões: nada de alíquota presumida", () => {
    expect(pricingProfileSchema.parse(profile)).toMatchObject({
      failureRatePct: "0",
      taxPct: "0",
      marketplaceFeePct: "0",
      paymentFeePct: "0",
      fixedFeePerTransaction: "0",
    });
  });

  it("margem + impostos + taxas devem somar menos de 100%", () => {
    const at100 = {
      ...profile,
      profitMarginPct: "60",
      taxPct: "30",
      marketplaceFeePct: "5",
      paymentFeePct: "5",
    };
    expect(pricingProfileSchema.safeParse(at100).success).toBe(false);
    expect(pricingProfileSchema.safeParse({ ...at100, paymentFeePct: "4.99" }).success).toBe(true);
  });

  it.each([
    ["falha 100%", { failureRatePct: "100" }],
    ["horas produtivas 0", { productiveHoursPerMonth: "0" }],
    ["horas produtivas > 744", { productiveHoursPerMonth: "745" }],
    ["tarifa negativa", { energyTariffKwh: "-0.1" }],
  ])("rejeita %s", (_label, override) => {
    expect(pricingProfileSchema.safeParse({ ...profile, ...override }).success).toBe(false);
  });
});

describe("overheadExpenseSchema", () => {
  it("valida nome e valor mensal", () => {
    expect(overheadExpenseSchema.safeParse({ name: "Aluguel", monthlyAmount: "500" }).success).toBe(
      true,
    );
    expect(overheadExpenseSchema.safeParse({ name: "", monthlyAmount: "500" }).success).toBe(false);
    expect(overheadExpenseSchema.safeParse({ name: "Aluguel", monthlyAmount: "-5" }).success).toBe(
      false,
    );
  });
});
