// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as ClientModule from "@/server/db/client";
import { ValidationError } from "@/server/errors";
import type { AccountContext } from "@/server/repositories/account";
import { addTestMember, createTestAccount, integration, useTestDatabase } from "@/test/db";
import type * as CatalogModule from "@/server/services/catalog";
import type * as CalculatorModule from "./index";

type Ids = Record<string, string>;

describe.skipIf(integration === "skip")("calculadora: cadastros reais → serviço → motor", () => {
  let catalog: typeof CatalogModule;
  let calculator: typeof CalculatorModule;
  let getDb: typeof ClientModule.getDb;
  let a: AccountContext;
  let b: AccountContext;
  let memberOfA: AccountContext;
  let ids: Ids; // cadastros da organização A (cenário B da Fase 4)
  let simple: Ids; // cenário A da Fase 4 (organização B, para não misturar indiretos)

  const create = async (
    service: { create(account: AccountContext, input: unknown): Promise<{ id: string }> },
    account: AccountContext,
    input: unknown,
  ) => (await service.create(account, input)).id;

  beforeAll(async () => {
    useTestDatabase();
    catalog = await import("@/server/services/catalog");
    calculator = await import("./index");
    ({ getDb } = await import("@/server/db/client"));
    a = await createTestAccount("alice");
    b = await createTestAccount("bruno");
    memberOfA = await addTestMember(a.organization.id, "MEMBER", "carla");

    // ---- cenário B (à mão, Fase 4) na organização A
    ids = {
      printer: await create(catalog.printerService, a, {
        name: "Máquina B",
        technology: "FDM",
        purchasePrice: "3000",
        lifespanHours: 10000,
        averagePowerWatts: "250",
      }),
      pla: await create(catalog.materialService, a, {
        name: "PLA B",
        type: "PLA",
        purchasePrice: "120",
        netWeight: "1",
        weightUnit: "KG",
        wasteRatePct: "5",
      }),
      petg: await create(catalog.materialService, a, {
        name: "PETG B",
        type: "PETG",
        purchasePrice: "80",
        netWeight: "500",
        weightUnit: "G",
        wasteRatePct: "10",
      }),
      prep: await create(catalog.laborOperationService, a, {
        name: "Preparação",
        kind: "PREPARATION",
        billingType: "TIME",
        defaultMinutes: "30",
      }),
      remove: await create(catalog.laborOperationService, a, {
        name: "Remover da mesa",
        kind: "OTHER",
        billingType: "TIME",
        defaultMinutes: "6",
      }),
      sand: await create(catalog.laborOperationService, a, {
        name: "Lixamento",
        kind: "SANDING",
        billingType: "TIME",
        defaultMinutes: "12",
      }),
      pack: await create(catalog.laborOperationService, a, {
        name: "Embalagem",
        kind: "PACKAGING",
        billingType: "FIXED",
        fixedPrice: "2.50",
      }),
      screw: await create(catalog.extraItemService, a, {
        name: "Parafuso",
        category: "SCREW",
        unitPrice: "0.25",
      }),
      box: await create(catalog.extraItemService, a, {
        name: "Caixa de envio",
        category: "PACKAGING",
        unitPrice: "3.50",
      }),
      profile: await create(catalog.pricingProfileService, a, {
        name: "Perfil B",
        profitMarginPct: "25",
        failureRatePct: "10",
        laborHourlyRate: "30",
        energyTariffKwh: "1.00",
        productiveHoursPerMonth: "160",
        taxPct: "6",
        marketplaceFeePct: "12",
        paymentFeePct: "2",
        fixedFeePerTransaction: "3.00",
      }),
    };
    await create(catalog.overheadExpenseService, a, { name: "Aluguel", monthlyAmount: "500" });
    await create(catalog.overheadExpenseService, a, { name: "Internet", monthlyAmount: "300" });

    // ---- cenário A (à mão, Fase 4) na organização B
    simple = {
      printer: await create(catalog.printerService, b, {
        name: "Máquina A",
        technology: "FDM",
        purchasePrice: "2400",
        lifespanHours: 6000,
        averagePowerWatts: "200",
        maintenanceCost: "300",
        maintenanceIntervalHours: 500,
      }),
      pla: await create(catalog.materialService, b, {
        name: "PLA A",
        type: "PLA",
        purchasePrice: "100",
        netWeight: "1",
        weightUnit: "KG",
      }),
      profile: await create(catalog.pricingProfileService, b, {
        name: "Perfil A",
        profitMarginPct: "30",
        laborHourlyRate: "30",
        energyTariffKwh: "0.80",
        productiveHoursPerMonth: "160",
        taxPct: "6",
        paymentFeePct: "4",
      }),
    };
  });

  afterAll(async () => {
    await getDb().$disconnect();
  });

  const requestB = (override: Record<string, unknown> = {}) => ({
    quantity: 1,
    printerId: ids.printer,
    printTime: { hours: 4, minutes: 0 },
    materials: [
      { materialId: ids.pla, grams: "40" },
      { materialId: ids.petg, grams: "10", wasteIncludedInConsumption: true },
    ],
    operations: [
      { operationId: ids.prep, scope: "JOB" },
      { operationId: ids.remove, scope: "ATTEMPT" },
      { operationId: ids.sand, scope: "UNIT" },
      { operationId: ids.pack, scope: "UNIT" },
    ],
    extras: [
      { extraItemId: ids.screw, scope: "UNIT", quantity: "4" },
      { extraItemId: ids.box, scope: "JOB", quantity: "1" },
    ],
    profileId: ids.profile,
    ...override,
  });

  const fieldErrors = async (promise: Promise<unknown>) => {
    try {
      await promise;
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      return (error as ValidationError).fieldErrors;
    }
    throw new Error("deveria lançar ValidationError");
  };

  it("cenário A feito à mão (custo 10,80; sugerido 18,00) a partir de cadastros reais", async () => {
    const { result } = await calculator.runCalculation(b, {
      quantity: 1,
      printerId: simple.printer,
      printTime: { hours: 5, minutes: 0 },
      materials: [{ materialId: simple.pla, grams: "50" }],
      profileId: simple.profile,
    });
    expect(result.totalCost).toBe("10.80");
    expect(result.minimum.unitPrice).toBe("12.00");
    expect(result.suggested).toMatchObject({
      unitPrice: "18.00",
      profit: "5.40",
      effectiveMarginPct: "30.00",
    });
  });

  it("cenário B feito à mão (custo 63,38; sugerido 120,70), com indiretos = soma das despesas ativas", async () => {
    const { result, context } = await calculator.runCalculation(a, requestB());
    expect(context).toMatchObject({
      printerName: "Máquina B",
      profileName: "Perfil B",
      monthlyFixedExpenses: "800.00",
    });
    expect(result.rates.overheadPerHour).toBe("5.000000");
    expect(result.costs).toMatchObject({
      materials: "6.64",
      overhead: "20.00",
      laborAttempt: "3.00",
      failureAllowance: "3.54",
      laborUnit: "8.50",
      laborJob: "15.00",
      extrasUnit: "1.00",
      extrasJob: "3.50",
    });
    expect(result.totalCost).toBe("63.38");
    expect(result.suggested).toMatchObject({ unitPrice: "120.70", profit: "30.19" });
    expect(result.minimum.unitPrice).toBe("82.98");
  });

  it("simula lotes (1, 5 e 10) e aplica desconto, como na Fase 4", async () => {
    const data = await calculator.runCalculation(
      a,
      requestB({ batchQuantities: [1, 5, 10], discount: { type: "PERCENT", value: "10" } }),
    );
    expect(data.batches.map((s) => s.result.suggested.unitPrice)).toEqual([
      "120.70",
      "89.42",
      "85.51",
    ]);
    expect(data.batches.map((s) => s.result.totalCost)).toEqual(["63.38", "242.89", "467.28"]);
    expect(data.discount).toMatchObject({ requestedUnitPrice: "108.63", clamped: false });
    expect(data.discount?.final.profit).toBe("20.52");

    const clamped = await calculator.runCalculation(
      a,
      requestB({ discount: { type: "PERCENT", value: "40" } }),
    );
    expect(clamped.discount).toMatchObject({ clamped: true });
    expect(clamped.discount?.final.unitPrice).toBe("82.98");
  });

  it("minutos informados substituem o tempo padrão da operação", async () => {
    const base = await calculator.runCalculation(a, requestB());
    const edited = await calculator.runCalculation(
      a,
      requestB({ operations: [{ operationId: ids.sand, scope: "UNIT", minutes: "24" }] }),
    );
    expect(edited.result.costs.laborUnit).toBe("12.00"); // 24 min × R$ 30/h
    expect(base.result.costs.laborUnit).toBe("8.50");
  });

  it("os preços vêm do banco: valores enviados pelo cliente são ignorados", async () => {
    const honest = await calculator.runCalculation(a, requestB());
    const tampered = await calculator.runCalculation(
      a,
      requestB({
        materials: [
          { materialId: ids.pla, grams: "40", purchasePrice: "0.01", netWeight: "9999" },
          { materialId: ids.petg, grams: "10", wasteIncludedInConsumption: true, unitPrice: "0" },
        ],
        unitCost: "0",
        profile: { profitMarginPct: "99" },
      }),
    );
    expect(tampered.result).toEqual(honest.result);
  });

  it("não usa cadastros de outra organização", async () => {
    const errors = await fieldErrors(calculator.runCalculation(b, requestB()));
    expect(errors).toMatchObject({
      printerId: [expect.any(String)],
      profileId: [expect.any(String)],
    });
  });

  it("recusa cadastros inativos (impressora, material, operação, extra, perfil)", async () => {
    const printer = await create(catalog.printerService, a, {
      name: "Velha",
      technology: "FDM",
      purchasePrice: "1000",
      lifespanHours: 5000,
      averagePowerWatts: "100",
    });
    await catalog.printerService.setStatus(a, printer, "INACTIVE");
    expect(
      await fieldErrors(calculator.runCalculation(a, requestB({ printerId: printer }))),
    ).toHaveProperty("printerId");

    const material = await create(catalog.materialService, a, {
      name: "Antigo",
      type: "ABS",
      purchasePrice: "50",
      netWeight: "1",
      weightUnit: "KG",
    });
    await catalog.materialService.setStatus(a, material, "INACTIVE");
    expect(
      await fieldErrors(
        calculator.runCalculation(
          a,
          requestB({ materials: [{ materialId: material, grams: "10" }] }),
        ),
      ),
    ).toHaveProperty(["materials.0.materialId"]);
  });

  it("SLA/MSLA ficam fora do MVP com mensagem clara", async () => {
    const sla = await create(catalog.printerService, a, {
      name: "Resina",
      technology: "SLA",
      purchasePrice: "3000",
      lifespanHours: 4000,
      averagePowerWatts: "60",
    });
    const errors = await fieldErrors(calculator.runCalculation(a, requestB({ printerId: sla })));
    expect(errors.printerId?.[0]).toMatch(/SLA.*FDM/);
  });

  it("operação de valor fixo não aceita minutos", async () => {
    const errors = await fieldErrors(
      calculator.runCalculation(
        a,
        requestB({ operations: [{ operationId: ids.pack, scope: "UNIT", minutes: "5" }] }),
      ),
    );
    expect(errors).toHaveProperty(["operations.0.minutes"]);
  });

  it("erros de validação apontam o campo (listas com índice)", async () => {
    const errors = await fieldErrors(
      calculator.runCalculation(
        a,
        requestB({
          materials: [{ materialId: ids.pla, grams: "0" }],
          printTime: { hours: 0, minutes: 0 },
          batchQuantities: [3, 3],
        }),
      ),
    );
    expect(Object.keys(errors).sort()).toEqual([
      "batchQuantities",
      "materials.0.grams",
      "printTime.hours",
    ]);
  });

  it("desconto inválido vira erro no campo do desconto", async () => {
    expect(
      await fieldErrors(
        calculator.runCalculation(a, requestB({ discount: { type: "PERCENT", value: "150" } })),
      ),
    ).toHaveProperty(["discount.value"]);
    expect(
      await fieldErrors(
        calculator.runCalculation(a, requestB({ discount: { type: "AMOUNT", value: "999.00" } })),
      ),
    ).toHaveProperty(["discount.value"]);
  });

  it("qualquer papel pode calcular (é só leitura): MEMBER obtém o mesmo resultado", async () => {
    const owner = await calculator.runCalculation(a, requestB());
    const member = await calculator.runCalculation(memberOfA, requestB());
    expect(member.result).toEqual(owner.result);
  });

  it("despesas inativas deixam de entrar no rateio", async () => {
    const extra = await create(catalog.overheadExpenseService, a, {
      name: "Temporária",
      monthlyAmount: "160",
    });
    const withExtra = await calculator.runCalculation(a, requestB());
    expect(withExtra.context.monthlyFixedExpenses).toBe("960.00");
    expect(withExtra.result.costs.overhead).toBe("24.00"); // 960/160 = 6,00/h × 4 h
    await catalog.overheadExpenseService.setStatus(a, extra, "INACTIVE");
    expect((await calculator.runCalculation(a, requestB())).context.monthlyFixedExpenses).toBe(
      "800.00",
    );
  });
});
