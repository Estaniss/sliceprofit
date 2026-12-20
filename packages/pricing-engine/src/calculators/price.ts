import { D, type DecimalInstance } from "../decimal";
import { failureAllowance } from "../formulas/failure";
import { laborLineCost } from "../formulas/labor";
import { machineRatesPerHour } from "../formulas/machine";
import { materialCostPerGram } from "../formulas/material";
import { overheadRatePerHour } from "../formulas/overhead";
import { priceBeforeRounding, type SalesRates } from "../formulas/price";
import { roundMoney, roundPercent, roundPriceUp, roundRate, toMoney } from "../rounding";
import type { CostBreakdown, MaterialDetail, PricingResult } from "../types";
import { parsePricingInput, type PricingInput } from "../validators/input";
import { ENGINE_VERSION } from "../version";
import { evaluateUnitPrice, type EvaluationContext } from "./evaluate";

const ZERO = new D(0);
const sum = (values: DecimalInstance[]) => values.reduce((total, value) => total.plus(value), ZERO);

/**
 * Calcula custo, preço mínimo e preço sugerido de uma peça (ou de um pedido de N unidades).
 * Determinístico e sem efeitos colaterais; lança PricingInputError para entrada inválida.
 *
 * Escopo dos custos:
 *  - por TENTATIVA (sofrem a taxa de falha): materiais, máquina, indiretos, mão de obra ATTEMPT;
 *  - por UNIDADE finalizada (não sofrem): mão de obra UNIT, extras UNIT;
 *  - do PEDIDO (uma vez, divididos pela quantidade): mão de obra JOB, extras JOB, taxa fixa.
 */
export function calculatePrice(rawInput: PricingInput): PricingResult {
  const input = parsePricingInput(rawInput);
  const { printer, profile } = input;
  const quantity = new D(input.quantity);

  const machine = machineRatesPerHour(printer, profile.energyTariffKwh);
  const overheadPerHour = overheadRatePerHour(
    profile.monthlyFixedExpenses,
    profile.productiveHoursPerMonth,
  );
  const failureRate = profile.failureRatePct.div(100);
  const printHoursTotal = input.printTimeHours.times(quantity);

  const materials: MaterialDetail[] = [];
  const materialCostsPerUnit: DecimalInstance[] = [];
  for (const line of input.materials) {
    const costPerGram = materialCostPerGram({
      purchasePrice: line.purchasePrice,
      netWeight: line.netWeight,
      unit: line.weightUnit,
    });
    const wasteFactor = line.wasteIncludedInConsumption
      ? new D(1)
      : new D(1).plus(line.wasteRatePct.div(100));
    const costPerUnit = line.grams.times(costPerGram).times(wasteFactor);
    materialCostsPerUnit.push(costPerUnit);
    materials.push({
      label: line.label,
      gramsPerUnit: line.grams.toString(),
      costPerGram: roundRate(costPerGram).toFixed(6),
      wasteFactor: wasteFactor.toString(),
      costPerUnit: costPerUnit.toDecimalPlaces(4, D.ROUND_HALF_UP).toFixed(4),
    });
  }

  const laborCost = (scope: "JOB" | "ATTEMPT" | "UNIT") =>
    sum(
      input.labor
        .filter((line) => line.scope === scope)
        .map((line) => laborLineCost(line, profile.laborHourlyRate)),
    );
  const extrasCost = (scope: "JOB" | "UNIT") =>
    sum(
      input.extras
        .filter((line) => line.scope === scope)
        .map((line) => line.quantity.times(line.unitPrice)),
    );

  // Cada linha é arredondada UMA vez; o total é a soma das linhas exibidas.
  const materialsLine = roundMoney(sum(materialCostsPerUnit).times(quantity));
  const depreciationLine = roundMoney(machine.depreciationPerHour.times(printHoursTotal));
  const energyLine = roundMoney(machine.energyPerHour.times(printHoursTotal));
  const maintenanceLine = roundMoney(machine.maintenancePerHour.times(printHoursTotal));
  const overheadLine = roundMoney(overheadPerHour.times(printHoursTotal));
  const laborAttemptLine = roundMoney(laborCost("ATTEMPT").times(quantity));

  const attemptBase = sum([
    materialsLine,
    depreciationLine,
    energyLine,
    maintenanceLine,
    overheadLine,
    laborAttemptLine,
  ]);
  const failureLine = roundMoney(failureAllowance(attemptBase, failureRate));

  const laborUnitLine = roundMoney(laborCost("UNIT").times(quantity));
  const laborJobLine = roundMoney(laborCost("JOB"));
  const extrasUnitLine = roundMoney(extrasCost("UNIT").times(quantity));
  const extrasJobLine = roundMoney(extrasCost("JOB"));

  const lines = {
    materials: materialsLine,
    machineDepreciation: depreciationLine,
    machineEnergy: energyLine,
    machineMaintenance: maintenanceLine,
    overhead: overheadLine,
    laborAttempt: laborAttemptLine,
    failureAllowance: failureLine,
    laborUnit: laborUnitLine,
    laborJob: laborJobLine,
    extrasUnit: extrasUnitLine,
    extrasJob: extrasJobLine,
  };
  const totalCost = sum(Object.values(lines));

  const fixedFee = roundMoney(profile.fixedFeePerTransaction);
  const rates: SalesRates = {
    profitMarginPct: profile.profitMarginPct,
    taxPct: profile.taxPct,
    marketplaceFeePct: profile.marketplaceFeePct,
    paymentFeePct: profile.paymentFeePct,
  };

  // Preço por unidade sempre PARA CIMA em centavos; o total do pedido é preço unitário × quantidade.
  const minimumUnit = roundPriceUp(
    priceBeforeRounding(totalCost, fixedFee, rates, false).div(quantity),
  );
  const suggestedUnit = roundPriceUp(
    priceBeforeRounding(totalCost, fixedFee, rates, true).div(quantity),
  );

  const context: EvaluationContext = {
    quantity: input.quantity,
    totalCost,
    fixedFee,
    taxPct: profile.taxPct,
    marketplaceFeePct: profile.marketplaceFeePct,
    paymentFeePct: profile.paymentFeePct,
    minimumUnitPrice: minimumUnit,
  };

  const costs: CostBreakdown = {
    materials: toMoney(lines.materials),
    machineDepreciation: toMoney(lines.machineDepreciation),
    machineEnergy: toMoney(lines.machineEnergy),
    machineMaintenance: toMoney(lines.machineMaintenance),
    overhead: toMoney(lines.overhead),
    laborAttempt: toMoney(lines.laborAttempt),
    failureAllowance: toMoney(lines.failureAllowance),
    laborUnit: toMoney(lines.laborUnit),
    laborJob: toMoney(lines.laborJob),
    extrasUnit: toMoney(lines.extrasUnit),
    extrasJob: toMoney(lines.extrasJob),
  };

  return {
    engineVersion: ENGINE_VERSION,
    quantity: input.quantity,
    rates: {
      depreciationPerHour: roundRate(machine.depreciationPerHour).toFixed(6),
      energyPerHour: roundRate(machine.energyPerHour).toFixed(6),
      maintenancePerHour: roundRate(machine.maintenancePerHour).toFixed(6),
      machinePerHour: roundRate(machine.totalPerHour).toFixed(6),
      overheadPerHour: roundRate(overheadPerHour).toFixed(6),
      laborPerHour: roundRate(profile.laborHourlyRate).toFixed(6),
    },
    hours: {
      printPerUnit: input.printTimeHours.toDecimalPlaces(4, D.ROUND_HALF_UP).toFixed(4),
      printTotal: printHoursTotal.toDecimalPlaces(4, D.ROUND_HALF_UP).toFixed(4),
      expectedPrintTotal: printHoursTotal
        .div(new D(1).minus(failureRate))
        .toDecimalPlaces(4, D.ROUND_HALF_UP)
        .toFixed(4),
    },
    materials,
    costs,
    totalCost: toMoney(totalCost),
    unitCost: toMoney(roundMoney(totalCost.div(quantity))),
    pricing: {
      profitMarginPct: roundPercent(profile.profitMarginPct).toFixed(2),
      taxPct: roundPercent(profile.taxPct).toFixed(2),
      marketplaceFeePct: roundPercent(profile.marketplaceFeePct).toFixed(2),
      paymentFeePct: roundPercent(profile.paymentFeePct).toFixed(2),
      fixedFee: toMoney(fixedFee),
    },
    minimum: evaluateUnitPrice(context, minimumUnit),
    suggested: evaluateUnitPrice(context, suggestedUnit),
  };
}
