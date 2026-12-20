import { D, type DecimalInstance } from "../decimal";

export type PrinterCostInput = {
  purchasePrice: DecimalInstance;
  lifespanHours: DecimalInstance;
  averagePowerWatts: DecimalInstance;
  maintenanceCost: DecimalInstance;
  maintenanceIntervalHours: DecimalInstance | null;
};

export type MachineRates = {
  depreciationPerHour: DecimalInstance;
  energyPerHour: DecimalInstance;
  maintenancePerHour: DecimalInstance;
  totalPerHour: DecimalInstance;
};

/**
 * Custo da máquina por hora de impressão:
 *  depreciação = valor de compra / vida útil (h);
 *  energia = (potência W / 1000) × tarifa por kWh;
 *  manutenção = custo de manutenção / intervalo (h); zero quando não há custo.
 * Quem usa multiplica pelas horas de impressão.
 */
export function machineRatesPerHour(
  printer: PrinterCostInput,
  energyTariffKwh: DecimalInstance,
): MachineRates {
  const depreciationPerHour = printer.purchasePrice.div(printer.lifespanHours);
  const energyPerHour = printer.averagePowerWatts.div(1000).times(energyTariffKwh);
  const maintenancePerHour =
    printer.maintenanceCost.gt(0) && printer.maintenanceIntervalHours
      ? printer.maintenanceCost.div(printer.maintenanceIntervalHours)
      : new D(0);
  return {
    depreciationPerHour,
    energyPerHour,
    maintenancePerHour,
    totalPerHour: depreciationPerHour.plus(energyPerHour).plus(maintenancePerHour),
  };
}
