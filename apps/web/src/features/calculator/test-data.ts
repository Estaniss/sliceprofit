import {
  applyDiscount,
  calculatePrice,
  simulateBatches,
  type PricingInput,
} from "@sliceprofit/pricing-engine";
import type { CalculationData, CalculatorOptions } from "./types";

export const ID = {
  printer: "11111111-1111-4111-8111-111111111111",
  resin: "12121212-1212-4212-8212-121212121212",
  material: "22222222-2222-4222-8222-222222222222",
  sanding: "33333333-3333-4333-8333-333333333333",
  packing: "34343434-3434-4434-8434-343434343434",
  prep: "35353535-3535-4535-8535-353535353535",
  screw: "44444444-4444-4444-8444-444444444444",
  profile: "55555555-5555-4555-8555-555555555555",
};

export const options: CalculatorOptions = {
  printers: [
    { id: ID.printer, name: "Ender 3", technology: "FDM" },
    { id: ID.resin, name: "Mars 4", technology: "MSLA" },
  ],
  materials: [{ id: ID.material, name: "PLA Branco", type: "PLA", costPerGram: "0.089900" }],
  operations: [
    {
      id: ID.sanding,
      name: "Lixamento",
      kind: "SANDING",
      billingType: "TIME",
      defaultMinutes: "12.00",
      fixedPrice: null,
    },
    {
      id: ID.packing,
      name: "Embalagem",
      kind: "PACKAGING",
      billingType: "FIXED",
      defaultMinutes: null,
      fixedPrice: "2.50",
    },
    {
      id: ID.prep,
      name: "Preparação",
      kind: "PREPARATION",
      billingType: "TIME",
      defaultMinutes: "30.00",
      fixedPrice: null,
    },
  ],
  extras: [{ id: ID.screw, name: "Parafuso M3", unitLabel: "un", unitPrice: "0.2500" }],
  profiles: [
    {
      id: ID.profile,
      name: "Venda direta",
      profitMarginPct: "30.00",
      failureRatePct: "0.00",
      laborHourlyRate: "30.00",
      energyTariffKwh: "0.8000",
      productiveHoursPerMonth: "160.00",
      taxPct: "6.00",
      marketplaceFeePct: "0.00",
      paymentFeePct: "4.00",
      fixedFeePerTransaction: "0.00",
    },
  ],
  monthlyFixedExpenses: "800.00",
};

/** Cenário A da Fase 4 (feito à mão): custo 10,80; mínimo 12,00; sugerido 18,00; lucro 5,40; margem 30%. */
export const engineInput: PricingInput = {
  quantity: 1,
  printer: {
    technology: "FDM",
    purchasePrice: "2400",
    lifespanHours: "6000",
    averagePowerWatts: "200",
    maintenanceCost: "300",
    maintenanceIntervalHours: "500",
  },
  printTimeHours: "5",
  materials: [
    { label: "PLA", grams: "50", purchasePrice: "100", netWeight: "1", weightUnit: "KG" },
  ],
  labor: [],
  extras: [],
  profile: {
    profitMarginPct: "30",
    failureRatePct: "0",
    laborHourlyRate: "30",
    energyTariffKwh: "0.80",
    monthlyFixedExpenses: "0",
    productiveHoursPerMonth: "160",
    taxPct: "6",
    marketplaceFeePct: "0",
    paymentFeePct: "4",
    fixedFeePerTransaction: "0",
  },
};

export function calculationData(
  overrides: {
    quantity?: number;
    batches?: number[];
    discount?: { type: "PERCENT" | "AMOUNT"; value: string };
  } = {},
): CalculationData {
  const input = { ...engineInput, quantity: overrides.quantity ?? 1 };
  const result = calculatePrice(input);
  return {
    context: {
      partName: "Suporte de fone",
      printerName: "Ender 3",
      profileName: "Venda direta",
      monthlyFixedExpenses: "800.00",
    },
    result,
    batches: overrides.batches ? simulateBatches(input, overrides.batches) : [],
    discount: overrides.discount ? applyDiscount(result, overrides.discount) : null,
  };
}
