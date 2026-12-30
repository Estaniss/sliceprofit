import type { AccountContext } from "@/server/repositories/account";

/** Valores originais do cenário B (reaproveitados para alterar e restaurar cadastros nos testes). */
export const printerB = {
  name: "Máquina B",
  technology: "FDM",
  purchasePrice: "3000",
  lifespanHours: 10000,
  averagePowerWatts: "250",
};
export const plaB = {
  name: "PLA B",
  type: "PLA",
  purchasePrice: "120",
  netWeight: "1",
  weightUnit: "KG",
  wasteRatePct: "5",
};
export const petgB = {
  name: "PETG B",
  type: "PETG",
  purchasePrice: "80",
  netWeight: "500",
  weightUnit: "G",
  wasteRatePct: "10",
};
export const profileB = {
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
};

type Service = { create(account: AccountContext, input: unknown): Promise<{ id: string }> };

/**
 * Cadastros do cenário B da Fase 4 (feito à mão) para a organização informada. Chamar após
 * useTestDatabase(). Resultado esperado com `calculationB`: custo 63,38; mínimo 82,98; sugerido 120,70.
 */
export async function createScenarioB(account: AccountContext) {
  const catalog = await import("@/server/services/catalog");
  const make = async (service: Service, input: unknown) =>
    (await service.create(account, input)).id;
  const ids = {
    printer: await make(catalog.printerService, printerB),
    pla: await make(catalog.materialService, plaB),
    petg: await make(catalog.materialService, petgB),
    prep: await make(catalog.laborOperationService, {
      name: "Preparação",
      kind: "PREPARATION",
      billingType: "TIME",
      defaultMinutes: "30",
    }),
    remove: await make(catalog.laborOperationService, {
      name: "Remover da mesa",
      kind: "OTHER",
      billingType: "TIME",
      defaultMinutes: "6",
    }),
    sand: await make(catalog.laborOperationService, {
      name: "Lixamento",
      kind: "SANDING",
      billingType: "TIME",
      defaultMinutes: "12",
    }),
    pack: await make(catalog.laborOperationService, {
      name: "Embalagem",
      kind: "PACKAGING",
      billingType: "FIXED",
      fixedPrice: "2.50",
    }),
    screw: await make(catalog.extraItemService, {
      name: "Parafuso",
      category: "SCREW",
      unitPrice: "0.25",
    }),
    box: await make(catalog.extraItemService, {
      name: "Caixa de envio",
      category: "PACKAGING",
      unitPrice: "3.50",
    }),
    profile: await make(catalog.pricingProfileService, profileB),
  };
  await make(catalog.overheadExpenseService, { name: "Aluguel", monthlyAmount: "800" });
  return ids;
}

export type ScenarioIds = Awaited<ReturnType<typeof createScenarioB>>;

export const calculationB = (ids: ScenarioIds, override: Record<string, unknown> = {}) => ({
  partName: "Suporte de fone",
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
