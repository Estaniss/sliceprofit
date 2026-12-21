// @vitest-environment node
import { calculatePrice } from "@sliceprofit/pricing-engine";
import Decimal from "decimal.js";
import { describe, expect, it } from "vitest";
import { calculationRequestSchema } from "@/features/calculator/schemas";
import type {
  ExtraItem,
  LaborOperation,
  Material,
  PricingProfile,
  Printer,
} from "@/generated/prisma/client";
import { ValidationError } from "@/server/errors";
import { buildEngineInput, printTimeToHours, type CalculationRecords } from "./build-input";

const d = (value: string) => new Decimal(value);
const ID = {
  printer: "11111111-1111-4111-8111-111111111111",
  pla: "22222222-2222-4222-8222-222222222222",
  petg: "33333333-3333-4333-8333-333333333333",
  prep: "44444444-4444-4444-8444-444444444444",
  remove: "55555555-5555-4555-8555-555555555555",
  sand: "66666666-6666-4666-8666-666666666666",
  pack: "77777777-7777-4777-8777-777777777777",
  screw: "88888888-8888-4888-8888-888888888888",
  box: "99999999-9999-4999-8999-999999999999",
  profile: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
};

const printer = {
  id: ID.printer,
  name: "Máquina B",
  technology: "FDM",
  purchasePrice: d("3000"),
  lifespanHours: 10000,
  averagePowerWatts: d("250"),
  maintenanceCost: d("0"),
  maintenanceIntervalHours: null,
} as unknown as Printer;
const material = (
  id: string,
  name: string,
  price: string,
  weight: string,
  unit: "G" | "KG",
  waste: string,
) =>
  [
    id,
    {
      id,
      name,
      purchasePrice: d(price),
      netWeight: d(weight),
      weightUnit: unit,
      wasteRatePct: d(waste),
    } as unknown as Material,
  ] as const;
const operation = (
  id: string,
  name: string,
  billing: "TIME" | "FIXED",
  minutes: string | null,
  fixed: string | null,
) =>
  [
    id,
    {
      id,
      name,
      billingType: billing,
      defaultMinutes: minutes ? d(minutes) : null,
      fixedPrice: fixed ? d(fixed) : null,
    } as unknown as LaborOperation,
  ] as const;

const records: CalculationRecords = {
  printer,
  materials: new Map([
    material(ID.pla, "PLA", "120", "1", "KG", "5"),
    material(ID.petg, "PETG suporte", "80", "500", "G", "10"),
  ]),
  operations: new Map([
    operation(ID.prep, "Preparação", "TIME", "30", null),
    operation(ID.remove, "Remover da mesa", "TIME", "6", null),
    operation(ID.sand, "Lixamento", "TIME", "12", null),
    operation(ID.pack, "Embalagem", "FIXED", null, "2.50"),
  ]),
  extras: new Map([
    [ID.screw, { id: ID.screw, name: "Parafuso", unitPrice: d("0.25") } as unknown as ExtraItem],
    [ID.box, { id: ID.box, name: "Caixa de envio", unitPrice: d("3.50") } as unknown as ExtraItem],
  ]),
  profile: {
    id: ID.profile,
    name: "Perfil B",
    profitMarginPct: d("25"),
    failureRatePct: d("10"),
    laborHourlyRate: d("30"),
    energyTariffKwh: d("1"),
    productiveHoursPerMonth: d("160"),
    taxPct: d("6"),
    marketplaceFeePct: d("12"),
    paymentFeePct: d("2"),
    fixedFeePerTransaction: d("3"),
  } as unknown as PricingProfile,
  monthlyFixedExpenses: "800.00",
};

const request = (override: Record<string, unknown> = {}) =>
  calculationRequestSchema.parse({
    quantity: 1,
    printerId: ID.printer,
    printTime: { hours: 4, minutes: 0 },
    materials: [
      { materialId: ID.pla, grams: "40" },
      { materialId: ID.petg, grams: "10", wasteIncludedInConsumption: true },
    ],
    operations: [
      { operationId: ID.prep, scope: "JOB" },
      { operationId: ID.remove, scope: "ATTEMPT" },
      { operationId: ID.sand, scope: "UNIT" },
      { operationId: ID.pack, scope: "UNIT" },
    ],
    extras: [
      { extraItemId: ID.screw, scope: "UNIT", quantity: "4" },
      { extraItemId: ID.box, scope: "JOB", quantity: "1" },
    ],
    profileId: ID.profile,
    ...override,
  });

describe("printTimeToHours", () => {
  it.each([
    [{ hours: 4, minutes: 0 }, "4.0000000000"],
    [{ hours: 1, minutes: 30 }, "1.5000000000"],
    [{ hours: 0, minutes: 20 }, "0.3333333333"],
    [{ hours: 0, minutes: 45 }, "0.7500000000"],
  ])("%j → %s h", (time, expected) => {
    expect(printTimeToHours(time)).toBe(expected);
  });
});

describe("buildEngineInput", () => {
  it("usa os valores dos cadastros e as flags do pedido", () => {
    const input = buildEngineInput(request(), records);
    expect(input.printer).toMatchObject({
      technology: "FDM",
      purchasePrice: "3000.00",
      lifespanHours: "10000",
      maintenanceIntervalHours: null,
    });
    expect(input.materials?.[0]).toMatchObject({
      label: "PLA",
      grams: "40",
      purchasePrice: "120.00",
      netWeight: "1.000",
      weightUnit: "KG",
      wasteRatePct: "5.00",
      wasteIncludedInConsumption: false,
    });
    expect(input.materials?.[1]).toMatchObject({
      label: "PETG suporte",
      weightUnit: "G",
      wasteIncludedInConsumption: true,
    });
    expect(input.labor).toEqual([
      { label: "Preparação", scope: "JOB", billing: "TIME", minutes: "30.00" },
      { label: "Remover da mesa", scope: "ATTEMPT", billing: "TIME", minutes: "6.00" },
      { label: "Lixamento", scope: "UNIT", billing: "TIME", minutes: "12.00" },
      { label: "Embalagem", scope: "UNIT", billing: "FIXED", amount: "2.50" },
    ]);
    expect(input.extras).toEqual([
      { label: "Parafuso", scope: "UNIT", quantity: "4", unitPrice: "0.2500" },
      { label: "Caixa de envio", scope: "JOB", quantity: "1", unitPrice: "3.5000" },
    ]);
    expect(input.profile).toMatchObject({
      monthlyFixedExpenses: "800.00",
      fixedFeePerTransaction: "3.00",
    });
  });

  it("reproduz o cenário B feito à mão: custo 63,38 e preço sugerido 120,70", () => {
    const result = calculatePrice(buildEngineInput(request(), records));
    expect(result.totalCost).toBe("63.38");
    expect(result.suggested.unitPrice).toBe("120.70");
  });

  it("os minutos informados substituem o tempo padrão da operação", () => {
    const input = buildEngineInput(
      request({ operations: [{ operationId: ID.sand, scope: "UNIT", minutes: "24" }] }),
      records,
    );
    expect(input.labor).toEqual([
      { label: "Lixamento", scope: "UNIT", billing: "TIME", minutes: "24" },
    ]);
  });

  it("operação de valor fixo não aceita minutos", () => {
    expect(() =>
      buildEngineInput(
        request({ operations: [{ operationId: ID.pack, scope: "UNIT", minutes: "5" }] }),
        records,
      ),
    ).toThrow(ValidationError);
  });

  it("referência inexistente vira erro no campo certo", () => {
    const unknown = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    for (const [override, path] of [
      [{ materials: [{ materialId: unknown, grams: "10" }] }, "materials.0.materialId"],
      [{ operations: [{ operationId: unknown }] }, "operations.0.operationId"],
      [{ extras: [{ extraItemId: unknown, quantity: "1" }] }, "extras.0.extraItemId"],
    ] as const) {
      try {
        buildEngineInput(request(override), records);
        throw new Error("deveria lançar");
      } catch (error) {
        expect(error).toBeInstanceOf(ValidationError);
        expect(Object.keys((error as ValidationError).fieldErrors)).toEqual([path]);
      }
    }
  });
});
