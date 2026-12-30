import "server-only";
import { materialCostPerGram } from "@sliceprofit/pricing-engine";
import type {
  Customer,
  ExtraItem,
  LaborOperation,
  Material,
  OverheadExpense,
  Printer,
  PricingProfile,
} from "@/generated/prisma/client";

// DTOs serializáveis (podem ir para componentes de cliente): decimais como texto, datas em ISO.

type Fixed = { toFixed(decimalPlaces: number): string };
const fixed = (value: Fixed, scale: number) => value.toFixed(scale);
const fixedOrNull = (value: Fixed | null, scale: number) => (value ? value.toFixed(scale) : null);

function base(row: {
  id: string;
  status: "ACTIVE" | "INACTIVE";
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.id,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toPrinterDto(row: Printer) {
  return {
    ...base(row),
    name: row.name,
    manufacturer: row.manufacturer,
    model: row.model,
    technology: row.technology,
    purchasePrice: fixed(row.purchasePrice, 2),
    lifespanHours: row.lifespanHours,
    averagePowerWatts: fixed(row.averagePowerWatts, 2),
    maintenanceCost: fixed(row.maintenanceCost, 2),
    maintenanceIntervalHours: row.maintenanceIntervalHours,
  };
}
export type PrinterDto = ReturnType<typeof toPrinterDto>;

export function toMaterialDto(row: Material) {
  return {
    ...base(row),
    name: row.name,
    manufacturer: row.manufacturer,
    type: row.type,
    color: row.color,
    purchasePrice: fixed(row.purchasePrice, 2),
    netWeight: fixed(row.netWeight, 3),
    weightUnit: row.weightUnit,
    density: fixedOrNull(row.density, 3),
    wasteRatePct: fixed(row.wasteRatePct, 2),
    /** Calculado pelo pricing-engine; nunca na interface. */
    costPerGram: materialCostPerGram({
      purchasePrice: row.purchasePrice.toString(),
      netWeight: row.netWeight.toString(),
      unit: row.weightUnit,
    }).toFixed(6),
  };
}
export type MaterialDto = ReturnType<typeof toMaterialDto>;

export function toExtraItemDto(row: ExtraItem) {
  return {
    ...base(row),
    name: row.name,
    category: row.category,
    unitLabel: row.unitLabel,
    unitPrice: fixed(row.unitPrice, 4),
  };
}
export type ExtraItemDto = ReturnType<typeof toExtraItemDto>;

export function toLaborOperationDto(row: LaborOperation) {
  return {
    ...base(row),
    name: row.name,
    kind: row.kind,
    billingType: row.billingType,
    defaultMinutes: fixedOrNull(row.defaultMinutes, 2),
    fixedPrice: fixedOrNull(row.fixedPrice, 2),
  };
}
export type LaborOperationDto = ReturnType<typeof toLaborOperationDto>;

export function toPricingProfileDto(row: PricingProfile) {
  return {
    ...base(row),
    name: row.name,
    profitMarginPct: fixed(row.profitMarginPct, 2),
    failureRatePct: fixed(row.failureRatePct, 2),
    laborHourlyRate: fixed(row.laborHourlyRate, 2),
    energyTariffKwh: fixed(row.energyTariffKwh, 4),
    productiveHoursPerMonth: fixed(row.productiveHoursPerMonth, 2),
    taxPct: fixed(row.taxPct, 2),
    marketplaceFeePct: fixed(row.marketplaceFeePct, 2),
    paymentFeePct: fixed(row.paymentFeePct, 2),
    fixedFeePerTransaction: fixed(row.fixedFeePerTransaction, 2),
  };
}
export type PricingProfileDto = ReturnType<typeof toPricingProfileDto>;

export function toOverheadExpenseDto(row: OverheadExpense) {
  return { ...base(row), name: row.name, monthlyAmount: fixed(row.monthlyAmount, 2) };
}
export type OverheadExpenseDto = ReturnType<typeof toOverheadExpenseDto>;

export function toCustomerDto(row: Customer) {
  return { ...base(row), name: row.name, email: row.email, phone: row.phone, notes: row.notes };
}
export type CustomerDto = ReturnType<typeof toCustomerDto>;
