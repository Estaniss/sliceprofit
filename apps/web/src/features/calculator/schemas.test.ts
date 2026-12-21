import { describe, expect, it } from "vitest";
import { calculationRequestSchema } from "./schemas";

const id = (n: number) =>
  `${String(n).repeat(8)}-${String(n).repeat(4)}-4${String(n).repeat(3)}-8${String(n).repeat(3)}-${String(n).repeat(12)}`;

const valid = {
  quantity: 1,
  printerId: id(1),
  printTime: { hours: 4, minutes: 30 },
  materials: [{ materialId: id(2), grams: "40" }],
  profileId: id(3),
};

const messages = (input: unknown) => {
  const result = calculationRequestSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
};

describe("calculationRequestSchema", () => {
  it("aceita o pedido mínimo e aplica os padrões", () => {
    const parsed = calculationRequestSchema.parse(valid);
    expect(parsed).toMatchObject({
      partName: null,
      operations: [],
      extras: [],
      batchQuantities: [],
    });
    expect(parsed.materials[0]).toEqual({
      materialId: id(2),
      grams: "40",
      wasteIncludedInConsumption: false,
    });
  });

  it("descarta campos desconhecidos: preço enviado pelo cliente não chega ao cálculo", () => {
    const parsed = calculationRequestSchema.parse({
      ...valid,
      materials: [{ materialId: id(2), grams: "40", purchasePrice: "0.01", unitPrice: "0" }],
      unitCost: "0",
    });
    expect(parsed.materials[0]).not.toHaveProperty("purchasePrice");
    expect(parsed).not.toHaveProperty("unitCost");
  });

  it.each([
    ["sem material", { materials: [] }, "materials"],
    ["id que não é UUID", { printerId: "abc" }, "printerId"],
    ["quantidade 0", { quantity: 0 }, "quantity"],
    ["tempo zerado", { printTime: { hours: 0, minutes: 0 } }, "printTime.hours"],
    ["minutos 60", { printTime: { hours: 1, minutes: 60 } }, "printTime.minutes"],
    ["horas negativas", { printTime: { hours: -1, minutes: 0 } }, "printTime.hours"],
    ["consumo zero", { materials: [{ materialId: id(2), grams: "0" }] }, "materials.0.grams"],
    [
      "consumo com vírgula (o formulário converte antes)",
      { materials: [{ materialId: id(2), grams: "1,5" }] },
      "materials.0.grams",
    ],
    [
      "escopo inválido",
      { operations: [{ operationId: id(4), scope: "MES" }] },
      "operations.0.scope",
    ],
    [
      "extra sem quantidade",
      { extras: [{ extraItemId: id(5), quantity: "0" }] },
      "extras.0.quantity",
    ],
    [
      "extra com escopo de tentativa",
      { extras: [{ extraItemId: id(5), quantity: "1", scope: "ATTEMPT" }] },
      "extras.0.scope",
    ],
    ["quantidades repetidas", { batchQuantities: [5, 5] }, "batchQuantities"],
    [
      "quantidades demais",
      { batchQuantities: Array.from({ length: 13 }, (_, i) => i + 1) },
      "batchQuantities",
    ],
    ["desconto de tipo inválido", { discount: { type: "X", value: "10" } }, "discount.type"],
  ])("recusa %s", (_label, override, path) => {
    expect(messages({ ...valid, ...override }).some((m) => m.startsWith(`${path}`))).toBe(true);
  });

  it("minutos da operação são opcionais (vazio vira null) e valida quando preenchidos", () => {
    const base = { operationId: id(4) };
    expect(
      calculationRequestSchema.parse({ ...valid, operations: [{ ...base, minutes: "" }] })
        .operations[0],
    ).toEqual({ operationId: id(4), scope: "UNIT", minutes: null });
    expect(
      calculationRequestSchema.parse({ ...valid, operations: [{ ...base, minutes: "12.5" }] })
        .operations[0]?.minutes,
    ).toBe("12.5");
    expect(messages({ ...valid, operations: [{ ...base, minutes: "0" }] }).length).toBeGreaterThan(
      0,
    );
  });
});
