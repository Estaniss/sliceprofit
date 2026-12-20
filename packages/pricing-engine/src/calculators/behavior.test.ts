import { describe, expect, it } from "vitest";
import { scenarioA, scenarioB } from "../__fixtures__/helpers";
import { PricingInputError, UnsupportedTechnologyError } from "../errors";
import type { PricingInput } from "./../validators/input";
import { applyDiscount } from "./discount";
import { evaluatePrice } from "./evaluate";
import { simulateBatches } from "./batch";
import { calculatePrice } from "./price";

const withProfile = (input: PricingInput, profile: Record<string, string>): PricingInput => ({
  ...input,
  profile: { ...input.profile, ...profile },
});

describe("escopo dos custos e falhas", () => {
  it("a taxa de falha só incide sobre os custos por tentativa", () => {
    const without = calculatePrice(withProfile(scenarioB(1), { failureRatePct: "0" }));
    const withFailure = calculatePrice(scenarioB(1));

    expect(without.costs.failureAllowance).toBe("0.00");
    expect(withFailure.costs.failureAllowance).toBe("3.54");
    // acabamento, embalagem, preparação e extras NÃO são multiplicados pela taxa de falha
    for (const key of ["laborUnit", "laborJob", "extrasUnit", "extrasJob"] as const) {
      expect(withFailure.costs[key]).toBe(without.costs[key]);
    }
    for (const key of [
      "materials",
      "machineDepreciation",
      "machineEnergy",
      "overhead",
      "laborAttempt",
    ] as const) {
      expect(withFailure.costs[key]).toBe(without.costs[key]);
    }
  });

  it("custo esperado = custo da tentativa / (1 − taxa)", () => {
    // 20% de falha: acréscimo = base × 0,20/0,80 = base/4; base = 5,00 + 2,00 + 0,80 + 3,00 = 10,80
    const result = calculatePrice(withProfile(scenarioA, { failureRatePct: "20" }));
    expect(result.costs.failureAllowance).toBe("2.70"); // 10,80 / 4
    expect(result.hours.expectedPrintTotal).toBe("6.2500"); // 5 h / 0,80
  });

  it("as despesas indiretas seguem as horas de MÁQUINA, não o tempo humano", () => {
    const base = calculatePrice(scenarioB(1));
    const moreLabor = calculatePrice({
      ...scenarioB(1),
      labor: [
        ...(scenarioB(1).labor ?? []),
        { label: "Extra", scope: "JOB", billing: "TIME", minutes: "600" },
      ],
    });
    expect(moreLabor.costs.overhead).toBe(base.costs.overhead);
    expect(moreLabor.costs.laborJob).not.toBe(base.costs.laborJob);
  });

  it("manutenção é zero sem custo e rateada pelo intervalo quando há custo", () => {
    expect(calculatePrice(scenarioB(1)).costs.machineMaintenance).toBe("0.00");
    expect(calculatePrice(scenarioA).costs.machineMaintenance).toBe("3.00");
  });
});

describe("consumo e desperdício", () => {
  const material = (override: Record<string, unknown>) =>
    ({
      ...scenarioA,
      materials: [
        {
          label: "PLA",
          grams: "100",
          purchasePrice: "100",
          netWeight: "1",
          weightUnit: "KG",
          ...override,
        },
      ],
      printer: {
        ...scenarioA.printer,
        purchasePrice: "0",
        maintenanceCost: "0",
        maintenanceIntervalHours: null,
        averagePowerWatts: "0",
      },
    }) as PricingInput;

  it("aplica o desperdício do cadastro quando a perda NÃO está no consumo", () => {
    expect(calculatePrice(material({ wasteRatePct: "10" })).costs.materials).toBe("11.00");
  });

  it("não conta a perda duas vezes quando ela já está no consumo informado", () => {
    expect(
      calculatePrice(material({ wasteRatePct: "10", wasteIncludedInConsumption: true })).costs
        .materials,
    ).toBe("10.00");
  });

  it("converte a unidade: 1 kg e 1000 g custam o mesmo por grama", () => {
    const kg = calculatePrice(material({ netWeight: "1", weightUnit: "KG" })).costs.materials;
    const g = calculatePrice(material({ netWeight: "1000", weightUnit: "G" })).costs.materials;
    expect(kg).toBe(g);
  });
});

describe("arredondamento", () => {
  const extra = (unitPrice: string): PricingInput => ({
    ...scenarioA,
    printer: {
      ...scenarioA.printer,
      purchasePrice: "0",
      maintenanceCost: "0",
      maintenanceIntervalHours: null,
      averagePowerWatts: "0",
    },
    materials: [{ label: "PLA", grams: "1", purchasePrice: "0", netWeight: "1", weightUnit: "KG" }],
    extras: [{ label: "x", scope: "UNIT", quantity: "1", unitPrice }],
  });

  it("custos: meio para cima (1,005 vira 1,01; em ponto flutuante daria 1,00)", () => {
    expect(calculatePrice(extra("1.005")).costs.extrasUnit).toBe("1.01");
    expect(calculatePrice(extra("1.004")).costs.extrasUnit).toBe("1.00");
  });

  it("preços: sempre para cima; valor já em centavos não sobe", () => {
    // custo 10,80 → mínimo exatamente 12,00 (não vira 12,01) e sugerido exatamente 18,00
    expect(calculatePrice(scenarioA).minimum.unitPrice).toBe("12.00");
    // 82,975 sobe para 82,98 (nunca desce para 82,97)
    expect(calculatePrice(scenarioB(1)).minimum.unitPrice).toBe("82.98");
  });

  it("o total do pedido é preço unitário × quantidade e o custo total é a soma das linhas exibidas", () => {
    const result = calculatePrice(scenarioB(7));
    expect(result.suggested.totalPrice).toBe((Number(result.suggested.unitPrice) * 7).toFixed(2));
    const lines = Object.values(result.costs).reduce(
      (sum, value) => sum + Math.round(Number(value) * 100),
      0,
    );
    expect(lines).toBe(Math.round(Number(result.totalCost) * 100));
  });
});

describe("validação da entrada", () => {
  const invalid = (input: unknown) => {
    try {
      calculatePrice(input as PricingInput);
    } catch (error) {
      expect(error).toBeInstanceOf(PricingInputError);
      return error as PricingInputError;
    }
    throw new Error("deveria ter lançado PricingInputError");
  };
  const paths = (error: PricingInputError) => error.issues.map((issue) => issue.path);

  it("margem + impostos + taxas ≥ 100% é recusado no campo da margem", () => {
    const error = invalid(
      withProfile(scenarioA, {
        profitMarginPct: "60",
        taxPct: "30",
        marketplaceFeePct: "5",
        paymentFeePct: "5",
      }),
    );
    expect(paths(error)).toContain("profile.profitMarginPct");
    expect(error.issues[0]?.message).toMatch(/menos de 100%/);
    expect(() =>
      calculatePrice(
        withProfile(scenarioA, {
          profitMarginPct: "60",
          taxPct: "30",
          marketplaceFeePct: "5",
          paymentFeePct: "4.99",
        }),
      ),
    ).not.toThrow();
  });

  it("taxa de falha de 100% é recusada (divisão por zero)", () => {
    expect(paths(invalid(withProfile(scenarioA, { failureRatePct: "100" })))).toContain(
      "profile.failureRatePct",
    );
  });

  it("SLA e MSLA ficam fora do MVP com erro explícito", () => {
    for (const technology of ["SLA", "MSLA"]) {
      const input = { ...scenarioA, printer: { ...scenarioA.printer, technology } } as PricingInput;
      expect(() => calculatePrice(input)).toThrow(UnsupportedTechnologyError);
    }
  });

  it.each([
    ["tempo zero", { printTimeHours: "0" }, "printTimeHours"],
    ["quantidade zero", { quantity: 0 }, "quantity"],
    ["quantidade fracionária", { quantity: 1.5 }, "quantity"],
    ["quantidade enorme", { quantity: 100_001 }, "quantity"],
    ["sem materiais", { materials: [] }, "materials"],
    ["número JS no lugar do texto decimal", { printTimeHours: 5 }, "printTimeHours"],
    ["texto não numérico", { printTimeHours: "cinco" }, "printTimeHours"],
    ["vírgula decimal", { printTimeHours: "1,5" }, "printTimeHours"],
    ["valor negativo", { printTimeHours: "-1" }, "printTimeHours"],
    ["notação científica", { printTimeHours: "1e3" }, "printTimeHours"],
  ])("recusa %s", (_label, override, path) => {
    expect(paths(invalid({ ...scenarioA, ...override }))).toContain(path);
  });

  it("recusa custo de manutenção sem intervalo, escopo inválido e linhas incoerentes", () => {
    expect(
      paths(
        invalid({
          ...scenarioA,
          printer: { ...scenarioA.printer, maintenanceIntervalHours: null },
        }),
      ),
    ).toContain("printer.maintenanceIntervalHours");
    expect(
      paths(
        invalid({
          ...scenarioA,
          labor: [{ label: "x", scope: "MES", billing: "TIME", minutes: "5" }],
        }),
      ),
    ).toContain("labor.0.scope");
    expect(
      paths(invalid({ ...scenarioA, labor: [{ label: "x", scope: "UNIT", billing: "TIME" }] })),
    ).toContain("labor.0.minutes");
    expect(
      paths(
        invalid({
          ...scenarioA,
          labor: [{ label: "x", scope: "UNIT", billing: "TIME", minutes: "0" }],
        }),
      ),
    ).toContain("labor.0.minutes");
  });

  it("junta todos os problemas de uma vez (não só o primeiro)", () => {
    const error = invalid({ ...scenarioA, printTimeHours: "0", quantity: 0 });
    expect(paths(error)).toEqual(expect.arrayContaining(["printTimeHours", "quantity"]));
  });

  it("não altera a entrada recebida", () => {
    const input = structuredClone(scenarioB(5));
    const copy = structuredClone(input);
    calculatePrice(input);
    expect(input).toEqual(copy);
  });

  it("é determinístico", () => {
    expect(calculatePrice(scenarioB(5))).toEqual(calculatePrice(scenarioB(5)));
  });
});

describe("reavaliar um preço (preço final negociado)", () => {
  const result = calculatePrice(scenarioB(1));

  it("calcula lucro e margem reais para outro preço", () => {
    // 100,00: impostos 6,00 + marketplace 12,00 + pagamento 2,00 + fixa 3,00 + custo 63,38 → lucro 13,62
    expect(evaluatePrice(result, "100.00")).toMatchObject({
      profit: "13.62",
      effectiveMarginPct: "13.62",
      belowMinimum: false,
    });
  });

  it("sinaliza preço abaixo do mínimo, com prejuízo", () => {
    // 80,00: 4,80 + 9,60 + 1,60 + 3,00 + 63,38 = 82,38 → prejuízo de 2,38 (−2,975% → −2,98%)
    expect(evaluatePrice(result, "80.00")).toMatchObject({
      profit: "-2.38",
      effectiveMarginPct: "-2.98",
      belowMinimum: true,
    });
  });

  it("no próprio preço mínimo o lucro é zero e não está abaixo do mínimo", () => {
    expect(evaluatePrice(result, result.minimum.unitPrice)).toMatchObject({
      profit: "0.00",
      belowMinimum: false,
    });
  });

  it.each(["abc", "-1", "10.005", "NaN", "Infinity"])("recusa preço inválido (%s)", (price) => {
    expect(() => evaluatePrice(result, price)).toThrow(PricingInputError);
  });
});

describe("desconto: nunca abaixo do mínimo", () => {
  const result = calculatePrice(scenarioB(1)); // sugerido 120,70; mínimo 82,98

  it("desconto percentual dentro do limite", () => {
    const discount = applyDiscount(result, { type: "PERCENT", value: "10" });
    expect(discount).toMatchObject({ requestedUnitPrice: "108.63", clamped: false });
    expect(discount.final).toMatchObject({
      unitPrice: "108.63",
      profit: "20.52",
      belowMinimum: false,
    });
  });

  it("desconto em valor", () => {
    expect(applyDiscount(result, { type: "AMOUNT", value: "5.00" }).final.unitPrice).toBe("115.70");
  });

  it("desconto grande é limitado ao preço mínimo e marcado", () => {
    const discount = applyDiscount(result, { type: "PERCENT", value: "40" });
    expect(discount).toMatchObject({ requestedUnitPrice: "72.42", clamped: true });
    expect(discount.final).toMatchObject({
      unitPrice: "82.98",
      profit: "0.00",
      belowMinimum: false,
    });
  });

  it("100% e valor igual ao preço também ficam no mínimo", () => {
    expect(applyDiscount(result, { type: "PERCENT", value: "100" })).toMatchObject({
      clamped: true,
    });
    expect(applyDiscount(result, { type: "AMOUNT", value: "120.70" }).final.unitPrice).toBe(
      "82.98",
    );
  });

  it("desconto zero mantém o preço sugerido", () => {
    expect(applyDiscount(result, { type: "PERCENT", value: "0" }).final.unitPrice).toBe("120.70");
  });

  it.each([
    [{ type: "PERCENT", value: "101" }],
    [{ type: "AMOUNT", value: "120.71" }],
    [{ type: "PERCENT", value: "-5" }],
    [{ type: "PERCENT", value: "dez" }],
  ] as const)("recusa desconto inválido %j", (discount) => {
    expect(() => applyDiscount(result, discount)).toThrow(PricingInputError);
  });
});

describe("simulação de lotes", () => {
  const scenarios = simulateBatches(scenarioB(1), [1, 5, 10]);
  const byQuantity = (quantity: number) => scenarios.find((s) => s.quantity === quantity)!.result;

  it("cada cenário é o cálculo completo daquela quantidade (não um desconto)", () => {
    for (const quantity of [1, 5, 10]) {
      expect(byQuantity(quantity)).toEqual(calculatePrice(scenarioB(quantity)));
    }
  });

  it("o preço unitário cai só porque os custos do pedido são diluídos", () => {
    expect(scenarios.map((s) => s.result.suggested.unitPrice)).toEqual([
      "120.70",
      "89.42",
      "85.51",
    ]);
    expect(scenarios.map((s) => s.result.minimum.unitPrice)).toEqual(["82.98", "61.48", "58.79"]);
    // por unidade, só preparação (15,00), caixa (3,50) e taxa fixa (3,00) mudam: o resto é linear
    expect(byQuantity(10).costs.materials).toBe("66.40");
    expect(byQuantity(10).costs.laborJob).toBe(byQuantity(1).costs.laborJob);
    expect(byQuantity(10).costs.extrasJob).toBe(byQuantity(1).costs.extrasJob);
    expect(byQuantity(10).pricing.fixedFee).toBe(byQuantity(1).pricing.fixedFee);
  });

  it("cada cenário respeita seu próprio mínimo", () => {
    for (const { result } of scenarios) {
      expect(result.suggested.belowMinimum).toBe(false);
      expect(Number(result.suggested.unitPrice)).toBeGreaterThanOrEqual(
        Number(result.minimum.unitPrice),
      );
    }
  });

  it("recusa lista vazia, repetida ou grande demais", () => {
    expect(() => simulateBatches(scenarioB(1), [])).toThrow(PricingInputError);
    expect(() => simulateBatches(scenarioB(1), [5, 5])).toThrow(PricingInputError);
    expect(() =>
      simulateBatches(
        scenarioB(1),
        Array.from({ length: 13 }, (_, i) => i + 1),
      ),
    ).toThrow(PricingInputError);
    expect(() => simulateBatches(scenarioB(1), [0])).toThrow(PricingInputError);
  });
});
