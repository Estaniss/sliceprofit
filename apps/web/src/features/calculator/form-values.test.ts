import { describe, expect, it } from "vitest";
import {
  buildCalculationRequest,
  calculatorResolver,
  toFormPath,
  type CalculatorFormValues,
} from "./form-values";

const ID = {
  printer: "11111111-1111-4111-8111-111111111111",
  material: "22222222-2222-4222-8222-222222222222",
  operation: "33333333-3333-4333-8333-333333333333",
  extra: "44444444-4444-4444-8444-444444444444",
  profile: "55555555-5555-4555-8555-555555555555",
};

const values = (override: Partial<CalculatorFormValues> = {}): CalculatorFormValues => ({
  partName: "Suporte de fone",
  quantity: "1",
  printerId: ID.printer,
  printHours: "4",
  printMinutes: "30",
  materials: [{ materialId: ID.material, grams: "40,5", wasteIncluded: false }],
  operations: [{ operationId: ID.operation, scope: "UNIT", minutes: "" }],
  extras: [{ extraItemId: ID.extra, scope: "UNIT", quantity: "4" }],
  profileId: ID.profile,
  batchQuantities: "",
  ...override,
});

describe("buildCalculationRequest", () => {
  it("converte pt-BR, inteiros e listas para o pedido do servidor", () => {
    const { payload, errors } = buildCalculationRequest(
      values({ batchQuantities: "1, 5; 10  50" }),
    );
    expect(errors).toEqual({});
    expect(payload).toEqual({
      partName: "Suporte de fone",
      quantity: 1,
      printerId: ID.printer,
      printTime: { hours: 4, minutes: 30 },
      materials: [{ materialId: ID.material, grams: "40.5", wasteIncludedInConsumption: false }],
      operations: [{ operationId: ID.operation, scope: "UNIT", minutes: "" }],
      extras: [{ extraItemId: ID.extra, scope: "UNIT", quantity: "4" }],
      profileId: ID.profile,
      batchQuantities: [1, 5, 10, 50],
    });
  });

  it("horas ou minutos vazios valem 0; quantidade vazia ou inválida é recusada pelo schema", () => {
    const { payload } = buildCalculationRequest(values({ printHours: "", quantity: "" }));
    expect(payload.printTime).toEqual({ hours: 0, minutes: 30 });
    expect(payload.quantity).toBeUndefined();
    expect(buildCalculationRequest(values({ quantity: "1,5" })).payload.quantity).toBeNaN();
    expect(
      buildCalculationRequest(values({ printMinutes: "3x" })).payload.printTime.minutes,
    ).toBeNaN();
  });

  it("valor ambíguo e quantidades de lote inválidas viram erros no campo certo", () => {
    const { errors } = buildCalculationRequest(
      values({
        materials: [{ materialId: ID.material, grams: "1.800", wasteIncluded: false }],
        extras: [{ extraItemId: ID.extra, scope: "UNIT", quantity: "abc" }],
        batchQuantities: "1, dez",
      }),
    );
    expect(Object.keys(errors).sort()).toEqual([
      "batchQuantities",
      "extras.0.quantity",
      "materials.0.grams",
    ]);
    expect(errors["materials.0.grams"]).toMatch(/ambíguo/);
  });
});

describe("toFormPath", () => {
  it.each([
    ["printTime.hours", "printHours"],
    ["printTime", "printHours"],
    ["printTime.minutes", "printMinutes"],
    ["batchQuantities", "batchQuantities"],
    ["batchQuantities.1", "batchQuantities"],
    ["materials", "materials.root"],
    ["materials.2.wasteIncludedInConsumption", "materials.2.wasteIncluded"],
    ["materials.0.grams", "materials.0.grams"],
    ["operations.1.minutes", "operations.1.minutes"],
    ["printerId", "printerId"],
  ])("%s → %s", (input, expected) => {
    expect(toFormPath(input)).toBe(expected);
  });
});

describe("calculatorResolver", () => {
  const run = (v: CalculatorFormValues) =>
    calculatorResolver(v, undefined, {
      fields: {},
      shouldUseNativeValidation: false,
      criteriaMode: "firstError",
    } as never);

  it("aceita um formulário válido", async () => {
    expect((await run(values())).errors).toEqual({});
  });

  it("aponta erros aninhados com os mesmos nomes do formulário", async () => {
    const { errors } = await run(
      values({
        printerId: "",
        printHours: "0",
        printMinutes: "0",
        materials: [{ materialId: "", grams: "0", wasteIncluded: false }],
      }),
    );
    expect(errors.printerId?.message).toBe("Escolha a impressora.");
    expect(errors.printHours?.message).toBe("Informe o tempo de impressão.");
    const materials = errors.materials as unknown as {
      materialId?: { message: string };
      grams?: { message: string };
    }[];
    expect(materials[0]?.materialId?.message).toBe("Escolha o material.");
    expect(materials[0]?.grams?.message).toMatch(/maior que 0/);
  });

  it("sem materiais o erro vai para o 'root' da lista", async () => {
    const { errors } = await run(values({ materials: [] }));
    expect((errors.materials as unknown as { root?: { message: string } }).root?.message).toBe(
      "Adicione ao menos um material.",
    );
  });

  it("erro de conversão (ambíguo) prevalece e bloqueia o envio", async () => {
    const result = await run(
      values({ materials: [{ materialId: ID.material, grams: "1.800", wasteIncluded: false }] }),
    );
    expect(result.values).toEqual({});
    const materials = result.errors.materials as unknown as { grams?: { message: string } }[];
    expect(materials[0]?.grams?.message).toMatch(/ambíguo/);
  });
});
