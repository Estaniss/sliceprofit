import { describe, expect, it } from "vitest";
import { scenarioA, scenarioB } from "../__fixtures__/helpers";
import { calculatePrice } from "./price";

/**
 * Cenários calculados À MÃO (calculadora), antes de existir o código. Os números abaixo não saem
 * do motor: se o motor divergir, quem erra é o motor. Veja docs/pricing-reference-scenarios.md.
 */
describe("Cenário A: só máquina e material, sem falhas nem indiretos", () => {
  // depreciação 2400/6000 = 0,40/h; energia 0,2 kW × 0,80 = 0,16/h; manutenção 300/500 = 0,60/h
  // máquina 1,16/h × 5 h = 5,80 (2,00 + 0,80 + 3,00); material 50 g × R$ 0,10/g = 5,00
  const result = calculatePrice(scenarioA);

  it("custos", () => {
    expect(result.rates).toMatchObject({
      depreciationPerHour: "0.400000",
      energyPerHour: "0.160000",
      maintenancePerHour: "0.600000",
      machinePerHour: "1.160000",
      overheadPerHour: "0.000000",
    });
    expect(result.costs).toMatchObject({
      materials: "5.00",
      machineDepreciation: "2.00",
      machineEnergy: "0.80",
      machineMaintenance: "3.00",
      overhead: "0.00",
      failureAllowance: "0.00",
    });
    expect(result.totalCost).toBe("10.80");
  });

  it("preço mínimo = 10,80 / (1 − 0,06 − 0,04) = 12,00 e sugerido = 10,80 / (1 − 0,40) = 18,00", () => {
    expect(result.minimum).toMatchObject({
      unitPrice: "12.00",
      profit: "0.00",
      effectiveMarginPct: "0.00",
    });
    expect(result.suggested).toMatchObject({
      unitPrice: "18.00",
      totalPrice: "18.00",
      deductions: { taxes: "1.08", marketplaceFee: "0.00", paymentFee: "0.72", fixedFee: "0.00" },
      profit: "5.40",
      effectiveMarginPct: "30.00",
    });
  });
});

describe("Cenário B: dois materiais, falhas, indiretos, mão de obra, extras e taxas", () => {
  it("quantidade 1", () => {
    const result = calculatePrice(scenarioB(1));
    expect(result.materials).toEqual([
      {
        label: "PLA",
        gramsPerUnit: "40",
        costPerGram: "0.120000",
        wasteFactor: "1.05",
        costPerUnit: "5.0400",
      },
      {
        label: "PETG suporte",
        gramsPerUnit: "10",
        costPerGram: "0.160000",
        wasteFactor: "1",
        costPerUnit: "1.6000",
      },
    ]);
    expect(result.hours).toEqual({
      printPerUnit: "4.0000",
      printTotal: "4.0000",
      expectedPrintTotal: "4.4444",
    });
    expect(result.costs).toEqual({
      materials: "6.64", // 5,04 (40 g × 0,12 × 1,05) + 1,60 (10 g × 0,16, perda já incluída)
      machineDepreciation: "1.20", // 3000/10000 × 4 h
      machineEnergy: "1.00", // 0,25 kW × 1,00 × 4 h
      machineMaintenance: "0.00",
      overhead: "20.00", // 800/160 = 5,00/h × 4 h
      laborAttempt: "3.00", // 6 min a R$ 30/h
      failureAllowance: "3.54", // (6,64+1,20+1,00+20,00+3,00) = 31,84 × 0,10/0,90 = 3,5377…
      laborUnit: "8.50", // lixar 12 min = 6,00 + embalagem 2,50
      laborJob: "15.00", // preparação 30 min
      extrasUnit: "1.00", // 4 parafusos × 0,25
      extrasJob: "3.50", // caixa de envio
    });
    expect(result.totalCost).toBe("63.38");
    // preço = (63,38 + 3,00) / (1 − 0,25 − 0,06 − 0,12 − 0,02) = 66,38 / 0,55 = 120,6909… → 120,70
    expect(result.suggested).toEqual({
      unitPrice: "120.70",
      totalPrice: "120.70",
      deductions: { taxes: "7.24", marketplaceFee: "14.48", paymentFee: "2.41", fixedFee: "3.00" },
      profit: "30.19",
      effectiveMarginPct: "25.01",
      belowMinimum: false,
    });
    // mínimo = 66,38 / (1 − 0,20) = 82,975 → 82,98; lucro 0
    expect(result.minimum).toMatchObject({
      unitPrice: "82.98",
      totalPrice: "82.98",
      profit: "0.00",
    });
  });

  it("quantidade 5: consumo, máquina e mão de obra crescem; preparação e caixa são diluídas", () => {
    const result = calculatePrice(scenarioB(5));
    expect(result.costs).toEqual({
      materials: "33.20",
      machineDepreciation: "6.00",
      machineEnergy: "5.00",
      machineMaintenance: "0.00",
      overhead: "100.00",
      laborAttempt: "15.00",
      failureAllowance: "17.69", // 159,20 × 0,10/0,90
      laborUnit: "42.50",
      laborJob: "15.00", // continua uma vez só
      extrasUnit: "5.00",
      extrasJob: "3.50", // continua uma vez só
    });
    expect(result.totalCost).toBe("242.89");
    expect(result.unitCost).toBe("48.58");
    // (242,89 + 3) / 0,55 = 447,0727… → por unidade 89,4145 → 89,42 (sempre para cima) → total 447,10
    expect(result.suggested).toMatchObject({
      unitPrice: "89.42",
      totalPrice: "447.10",
      deductions: { taxes: "26.83", marketplaceFee: "53.65", paymentFee: "8.94", fixedFee: "3.00" },
      profit: "111.79",
      effectiveMarginPct: "25.00",
    });
    expect(result.minimum).toMatchObject({
      unitPrice: "61.48",
      totalPrice: "307.40",
      profit: "0.03",
    });
  });

  it("quantidade 10", () => {
    const result = calculatePrice(scenarioB(10));
    expect(result.totalCost).toBe("467.28");
    expect(result.suggested).toMatchObject({
      unitPrice: "85.51",
      totalPrice: "855.10",
      profit: "213.80",
      effectiveMarginPct: "25.00",
    });
    expect(result.minimum).toMatchObject({ unitPrice: "58.79", totalPrice: "587.90" });
  });
});
