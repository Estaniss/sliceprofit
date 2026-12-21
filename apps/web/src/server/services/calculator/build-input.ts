import "server-only";
import { D, type PricingInput } from "@sliceprofit/pricing-engine";
import type { CalculationRequest } from "@/features/calculator/schemas";
import type {
  ExtraItem,
  LaborOperation,
  Material,
  PricingProfile,
  Printer,
} from "@/generated/prisma/client";
import { ValidationError } from "@/server/errors";

/** Registros do banco que o pedido referencia, já resolvidos (ativos e da organização). */
export type CalculationRecords = {
  printer: Printer;
  materials: ReadonlyMap<string, Material>;
  operations: ReadonlyMap<string, LaborOperation>;
  extras: ReadonlyMap<string, ExtraItem>;
  profile: PricingProfile;
  /** Soma das despesas indiretas ativas ("710.00"). */
  monthlyFixedExpenses: string;
};

type Fixed = { toFixed(decimalPlaces: number): string };
const text = (value: Fixed, places: number) => value.toFixed(places);

/** Horas e minutos digitados → horas decimais em texto (10 casas; erro < 1e-10 h). */
export function printTimeToHours(time: { hours: number; minutes: number }): string {
  return new D(time.hours).plus(new D(time.minutes).div(60)).toFixed(10);
}

function missing(path: string, message: string): never {
  throw new ValidationError({ [path]: [message] });
}

/**
 * Monta a entrada do motor a partir do pedido (IDs e quantidades) e dos registros do banco.
 * Os preços e parâmetros vêm SEMPRE dos registros, nunca do pedido. Função pura.
 */
export function buildEngineInput(
  request: CalculationRequest,
  records: CalculationRecords,
): PricingInput {
  const { printer, profile } = records;

  return {
    quantity: request.quantity,
    printer: {
      technology: printer.technology,
      purchasePrice: text(printer.purchasePrice, 2),
      lifespanHours: String(printer.lifespanHours),
      averagePowerWatts: text(printer.averagePowerWatts, 2),
      maintenanceCost: text(printer.maintenanceCost, 2),
      maintenanceIntervalHours:
        printer.maintenanceIntervalHours === null ? null : String(printer.maintenanceIntervalHours),
    },
    printTimeHours: printTimeToHours(request.printTime),
    materials: request.materials.map((line, index) => {
      const material = records.materials.get(line.materialId);
      if (!material)
        return missing(`materials.${index}.materialId`, "Material não encontrado ou inativo.");
      return {
        label: material.name,
        grams: line.grams,
        purchasePrice: text(material.purchasePrice, 2),
        netWeight: text(material.netWeight, 3),
        weightUnit: material.weightUnit,
        wasteRatePct: text(material.wasteRatePct, 2),
        wasteIncludedInConsumption: line.wasteIncludedInConsumption,
      };
    }),
    labor: request.operations.map((line, index) => {
      const operation = records.operations.get(line.operationId);
      if (!operation)
        return missing(`operations.${index}.operationId`, "Operação não encontrada ou inativa.");

      if (operation.billingType === "FIXED") {
        if (line.minutes !== null) {
          return missing(`operations.${index}.minutes`, "Operação de valor fixo não tem tempo.");
        }
        return {
          label: operation.name,
          scope: line.scope,
          billing: "FIXED" as const,
          amount: text(operation.fixedPrice ?? new D(0), 2),
        };
      }
      const minutes =
        line.minutes ?? (operation.defaultMinutes ? text(operation.defaultMinutes, 2) : null);
      if (minutes === null) return missing(`operations.${index}.minutes`, "Informe os minutos.");
      return { label: operation.name, scope: line.scope, billing: "TIME" as const, minutes };
    }),
    extras: request.extras.map((line, index) => {
      const item = records.extras.get(line.extraItemId);
      if (!item) return missing(`extras.${index}.extraItemId`, "Item não encontrado ou inativo.");
      return {
        label: item.name,
        scope: line.scope,
        quantity: line.quantity,
        unitPrice: text(item.unitPrice, 4),
      };
    }),
    profile: {
      profitMarginPct: text(profile.profitMarginPct, 2),
      failureRatePct: text(profile.failureRatePct, 2),
      laborHourlyRate: text(profile.laborHourlyRate, 2),
      energyTariffKwh: text(profile.energyTariffKwh, 4),
      monthlyFixedExpenses: records.monthlyFixedExpenses,
      productiveHoursPerMonth: text(profile.productiveHoursPerMonth, 2),
      taxPct: text(profile.taxPct, 2),
      marketplaceFeePct: text(profile.marketplaceFeePct, 2),
      paymentFeePct: text(profile.paymentFeePct, 2),
      fixedFeePerTransaction: text(profile.fixedFeePerTransaction, 2),
    },
  };
}
