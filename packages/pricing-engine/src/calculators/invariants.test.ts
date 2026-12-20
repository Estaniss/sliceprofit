import { describe, expect, it } from "vitest";
import { D } from "../decimal";
import type { PricingInput } from "../validators/input";
import { calculatePrice } from "./price";

// Gerador pseudoaleatório com semente fixa (mulberry32): os mesmos 400 casos a cada execução.
function prng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInput(random: () => number): PricingInput {
  const int = (min: number, max: number) => Math.floor(random() * (max - min + 1)) + min;
  const pick = <T>(items: readonly T[]) => items[int(0, items.length - 1)]!;
  const text = (max: number, places: number) =>
    (int(1, max * 10 ** places) / 10 ** places).toFixed(places);
  const maintenance = random() < 0.5;
  return {
    quantity: pick([1, 1, 2, 3, 5, 10, 50, 100]),
    printer: {
      technology: "FDM",
      purchasePrice: text(9000, 2),
      lifespanHours: text(12000, 0),
      averagePowerWatts: text(500, 1),
      maintenanceCost: maintenance ? text(800, 2) : "0",
      maintenanceIntervalHours: maintenance ? text(1500, 0) : null,
    },
    printTimeHours: text(30, 2),
    materials: Array.from({ length: int(1, 3) }, (_, i) => ({
      label: `m${i}`,
      grams: text(400, 1),
      purchasePrice: text(300, 2),
      netWeight: pick(["0.5", "1", "2", "250", "1000"]),
      weightUnit: pick(["G", "KG"] as const),
      wasteRatePct: pick(["0", "5", "7.5", "10"]),
      wasteIncludedInConsumption: random() < 0.3,
    })),
    labor: Array.from({ length: int(0, 3) }, (_, i) =>
      random() < 0.6
        ? {
            label: `o${i}`,
            scope: pick(["JOB", "ATTEMPT", "UNIT"] as const),
            billing: "TIME" as const,
            minutes: text(90, 1),
          }
        : {
            label: `o${i}`,
            scope: pick(["JOB", "ATTEMPT", "UNIT"] as const),
            billing: "FIXED" as const,
            amount: text(20, 2),
          },
    ),
    extras: Array.from({ length: int(0, 2) }, (_, i) => ({
      label: `e${i}`,
      scope: pick(["JOB", "UNIT"] as const),
      quantity: text(8, 1),
      unitPrice: text(12, 4),
    })),
    profile: {
      profitMarginPct: pick(["0", "10", "25", "40"]),
      failureRatePct: pick(["0", "5", "10", "20"]),
      laborHourlyRate: text(90, 2),
      energyTariffKwh: text(2, 4),
      monthlyFixedExpenses: pick(["0", text(3000, 2)]),
      productiveHoursPerMonth: text(400, 0),
      taxPct: pick(["0", "6", "8.5"]),
      marketplaceFeePct: pick(["0", "12", "16"]),
      paymentFeePct: pick(["0", "2", "4.5"]),
      fixedFeePerTransaction: pick(["0", text(8, 2)]),
    },
  };
}

const NUMERIC = /^-?\d+(\.\d+)?$/;
const cents = (text: string) => new D(text).times(100).toNumber();

describe("propriedades que valem para QUALQUER entrada válida (400 casos, semente fixa)", () => {
  const random = prng(4242);
  const cases = Array.from({ length: 400 }, () => {
    const input = randomInput(random);
    return { input, result: calculatePrice(input) };
  });

  it("nenhum valor é NaN/Infinity ou texto não numérico", () => {
    const walk = (value: unknown): string[] =>
      typeof value === "string"
        ? [value]
        : value && typeof value === "object"
          ? Object.values(value).flatMap(walk)
          : [];
    for (const { result } of cases) {
      const { materials } = result;
      const rest: Record<string, unknown> = { ...result };
      delete rest.engineVersion;
      delete rest.materials;
      const numeric = [
        ...walk(rest),
        ...materials.flatMap((m) => walk({ ...m, label: undefined })),
      ];
      for (const text of numeric) expect(text, JSON.stringify(result)).toMatch(NUMERIC);
    }
  });

  it("custo total = soma das linhas exibidas, em centavos exatos", () => {
    for (const { result } of cases) {
      const sum = Object.values(result.costs).reduce((total, value) => total + cents(value), 0);
      expect(sum).toBe(cents(result.totalCost));
    }
  });

  it("preço total = preço unitário × quantidade; mínimo ≤ sugerido", () => {
    for (const { result } of cases) {
      for (const price of [result.minimum, result.suggested]) {
        expect(cents(price.totalPrice)).toBe(cents(price.unitPrice) * result.quantity);
      }
      expect(cents(result.minimum.unitPrice)).toBeLessThanOrEqual(
        cents(result.suggested.unitPrice),
      );
      expect(result.minimum.belowMinimum).toBe(false);
      expect(result.suggested.belowMinimum).toBe(false);
    }
  });

  it("no preço mínimo o lucro é ~0 (só a diferença de arredondar para cima)", () => {
    for (const { result } of cases) {
      const profit = cents(result.minimum.profit);
      expect(profit).toBeGreaterThanOrEqual(-2);
      expect(profit).toBeLessThanOrEqual(result.quantity + 2);
    }
  });

  it("no preço sugerido o lucro atinge a margem pedida (tolerância de 2 centavos de arredondamento)", () => {
    for (const { input, result } of cases) {
      const target = new D(input.profile.profitMarginPct)
        .div(100)
        .times(result.suggested.totalPrice)
        .times(100);
      expect(cents(result.suggested.profit)).toBeGreaterThanOrEqual(target.toNumber() - 2);
    }
  });

  it("sem taxa de falha não há acréscimo; com taxa, ele nunca é negativo", () => {
    for (const { input, result } of cases) {
      const allowance = cents(result.costs.failureAllowance);
      expect(allowance).toBeGreaterThanOrEqual(0);
      if (input.profile.failureRatePct === "0") expect(allowance).toBe(0);
    }
  });
});
