// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  buildCalculationRequest,
  type CalculatorFormValues,
} from "@/features/calculator/form-values";
import type * as ClientModule from "@/server/db/client";
import type { AccountContext } from "@/server/repositories/account";
import type * as CatalogModule from "@/server/services/catalog";
import { createTestAccount, integration, useTestDatabase } from "@/test/db";
import type * as CalculatorModule from "./index";

/**
 * Contrato formulário ⇄ servidor: o que a tela monta a partir do texto digitado (pt-BR) precisa ser
 * aceito pelo serviço real, com cadastros no banco, e chegar aos valores do cenário feito à mão.
 */
describe.skipIf(integration === "skip")(
  "calculadora: o pedido montado pelo formulário é aceito pelo servidor",
  () => {
    let catalog: typeof CatalogModule;
    let calculator: typeof CalculatorModule;
    let getDb: typeof ClientModule.getDb;
    let account: AccountContext;
    let ids: Record<string, string>;

    const create = async (
      service: { create(a: AccountContext, i: unknown): Promise<{ id: string }> },
      input: unknown,
    ) => (await service.create(account, input)).id;

    beforeAll(async () => {
      useTestDatabase();
      catalog = await import("@/server/services/catalog");
      calculator = await import("./index");
      ({ getDb } = await import("@/server/db/client"));
      account = await createTestAccount("alice");
      ids = {
        printer: await create(catalog.printerService, {
          name: "Máquina B",
          technology: "FDM",
          purchasePrice: "3000",
          lifespanHours: 10000,
          averagePowerWatts: "250",
        }),
        pla: await create(catalog.materialService, {
          name: "PLA B",
          type: "PLA",
          purchasePrice: "120",
          netWeight: "1",
          weightUnit: "KG",
          wasteRatePct: "5",
        }),
        petg: await create(catalog.materialService, {
          name: "PETG B",
          type: "PETG",
          purchasePrice: "80",
          netWeight: "500",
          weightUnit: "G",
          wasteRatePct: "10",
        }),
        prep: await create(catalog.laborOperationService, {
          name: "Preparação",
          kind: "PREPARATION",
          billingType: "TIME",
          defaultMinutes: "30",
        }),
        remove: await create(catalog.laborOperationService, {
          name: "Remover da mesa",
          kind: "OTHER",
          billingType: "TIME",
          defaultMinutes: "6",
        }),
        sand: await create(catalog.laborOperationService, {
          name: "Lixamento",
          kind: "SANDING",
          billingType: "TIME",
          defaultMinutes: "12",
        }),
        pack: await create(catalog.laborOperationService, {
          name: "Embalagem",
          kind: "PACKAGING",
          billingType: "FIXED",
          fixedPrice: "2.50",
        }),
        screw: await create(catalog.extraItemService, {
          name: "Parafuso",
          category: "SCREW",
          unitPrice: "0.25",
        }),
        box: await create(catalog.extraItemService, {
          name: "Caixa de envio",
          category: "PACKAGING",
          unitPrice: "3.50",
        }),
        profile: await create(catalog.pricingProfileService, {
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
      await create(catalog.overheadExpenseService, { name: "Aluguel", monthlyAmount: "800" });
    });

    afterAll(async () => {
      await getDb().$disconnect();
    });

    const typed = (override: Partial<CalculatorFormValues> = {}): CalculatorFormValues => ({
      partName: "Peça do cenário B",
      quantity: "1",
      printerId: ids.printer!,
      printHours: "4",
      printMinutes: "",
      materials: [
        { materialId: ids.pla!, grams: "40,0", wasteIncluded: false },
        { materialId: ids.petg!, grams: "10", wasteIncluded: true },
      ],
      operations: [
        { operationId: ids.prep!, scope: "JOB", minutes: "" },
        { operationId: ids.remove!, scope: "ATTEMPT", minutes: "" },
        { operationId: ids.sand!, scope: "UNIT", minutes: "" },
        { operationId: ids.pack!, scope: "UNIT", minutes: "" },
      ],
      extras: [
        { extraItemId: ids.screw!, scope: "UNIT", quantity: "4" },
        { extraItemId: ids.box!, scope: "JOB", quantity: "1" },
      ],
      profileId: ids.profile!,
      batchQuantities: "1, 5, 10",
      ...override,
    });

    it("textos pt-BR do formulário → mesmo resultado do cenário B feito à mão", async () => {
      const { payload, errors } = buildCalculationRequest(typed());
      expect(errors).toEqual({});
      const data = await calculator.runCalculation(account, payload);
      expect(data.result.totalCost).toBe("63.38");
      expect(data.result.suggested).toMatchObject({ unitPrice: "120.70", profit: "30.19" });
      expect(data.batches.map((b) => b.result.suggested.unitPrice)).toEqual([
        "120.70",
        "89.42",
        "85.51",
      ]);
    });

    it("vírgula decimal e minutos informados chegam ao motor", async () => {
      const { payload } = buildCalculationRequest(
        typed({
          printHours: "3",
          printMinutes: "30",
          operations: [{ operationId: ids.sand!, scope: "UNIT", minutes: "24,5" }],
          extras: [],
          batchQuantities: "",
        }),
      );
      const data = await calculator.runCalculation(account, payload);
      // 24,5 min × R$ 30/h = 12,25 por unidade; 3 h 30 min = 3,5 h
      expect(data.result.costs.laborUnit).toBe("12.25");
      expect(data.result.hours.printPerUnit).toBe("3.5000");
    });

    it("o desconto montado pela tela (pt-BR → texto) é aplicado pelo servidor", async () => {
      const { payload } = buildCalculationRequest(typed({ batchQuantities: "" }));
      const data = await calculator.runCalculation(account, {
        ...payload,
        discount: { type: "PERCENT", value: "10" },
      });
      expect(data.discount).toMatchObject({ requestedUnitPrice: "108.63", clamped: false });
    });

    it("campos vazios nunca derrubam o servidor: voltam como erros de campo", async () => {
      const { payload } = buildCalculationRequest(
        typed({
          printHours: "",
          printMinutes: "",
          materials: [{ materialId: "", grams: "", wasteIncluded: false }],
        }),
      );
      await expect(calculator.runCalculation(account, payload)).rejects.toMatchObject({
        fieldErrors: expect.objectContaining({
          "materials.0.materialId": expect.any(Array),
          "printTime.hours": expect.any(Array),
        }),
      });
    });
  },
);
