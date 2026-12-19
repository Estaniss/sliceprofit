import { describe, expect, it } from "vitest";
import { materialSchema } from "@/features/materials/schemas";
import { printerSchema } from "@/features/printers/schemas";
import { createPtBrResolver, toPayload, type PtBrFormSpec } from "./ptbr";

const PRINTER_SPEC: PtBrFormSpec = {
  decimals: ["purchasePrice", "averagePowerWatts"],
  defaultedDecimals: ["maintenanceCost"],
  ints: ["lifespanHours"],
  optionalInts: ["maintenanceIntervalHours"],
};

const printerValues = {
  name: "Ender 3",
  manufacturer: "",
  model: "",
  technology: "FDM",
  purchasePrice: "1.800,50",
  lifespanHours: "5000",
  averagePowerWatts: "150",
  maintenanceCost: "",
  maintenanceIntervalHours: "",
};

describe("toPayload", () => {
  it("converte pt-BR, inteiros e vazios conforme o spec", () => {
    const { payload, errors } = toPayload(printerValues, PRINTER_SPEC);
    expect(errors).toEqual({});
    expect(payload).toMatchObject({
      purchasePrice: "1800.50",
      averagePowerWatts: "150",
      lifespanHours: 5000,
      maintenanceIntervalHours: null,
      manufacturer: "",
    });
    expect("maintenanceCost" in payload).toBe(false);
  });

  it("inteiro vazio vira undefined e texto inválido vira NaN (o schema recusa os dois)", () => {
    expect(
      toPayload({ ...printerValues, lifespanHours: "" }, PRINTER_SPEC).payload.lifespanHours,
    ).toBeUndefined();
    expect(
      toPayload({ ...printerValues, lifespanHours: "10,5" }, PRINTER_SPEC).payload.lifespanHours,
    ).toBeNaN();
  });

  it("devolve erro por campo para valor ambíguo ou inválido", () => {
    const { errors } = toPayload(
      { ...printerValues, purchasePrice: "1.800", averagePowerWatts: "abc" },
      PRINTER_SPEC,
    );
    expect(errors.purchasePrice).toMatch(/ambíguo/);
    expect(errors.averagePowerWatts).toMatch(/número válido/);
  });
});

describe("createPtBrResolver (usa o mesmo schema do servidor)", () => {
  const resolver = createPtBrResolver(printerSchema, PRINTER_SPEC);
  const run = (values: Record<string, unknown>) =>
    resolver(values, undefined, {
      fields: {},
      shouldUseNativeValidation: false,
      criteriaMode: "firstError",
    } as never);

  it("aceita valores válidos digitados em pt-BR", async () => {
    const result = await run(printerValues);
    expect(result.errors).toEqual({});
  });

  it("mostra erro de campo do schema (nome vazio, potência zero)", async () => {
    const result = await run({ ...printerValues, name: " ", averagePowerWatts: "0" });
    expect(result.errors).toMatchObject({
      name: { message: "Informe o nome." },
      averagePowerWatts: { message: expect.stringContaining("maior que 0") },
    });
  });

  it("valor ambíguo aparece como erro mesmo que o schema aceitasse o texto cru", async () => {
    const result = await run({ ...printerValues, purchasePrice: "1.800" });
    expect(result.errors).toMatchObject({
      purchasePrice: { message: expect.stringMatching(/ambíguo/) },
    });
    expect(result.values).toEqual({});
  });

  it("regra entre campos do schema chega ao formulário (manutenção exige intervalo)", async () => {
    const result = await run({ ...printerValues, maintenanceCost: "100,00" });
    expect(result.errors).toMatchObject({
      maintenanceIntervalHours: { message: expect.stringContaining("intervalo") },
    });
  });

  it("material: densidade opcional vazia e desperdício vazio valem o padrão", async () => {
    const materialResolver = createPtBrResolver(materialSchema, {
      decimals: ["purchasePrice", "netWeight"],
      optionalDecimals: ["density"],
      defaultedDecimals: ["wasteRatePct"],
    });
    const result = await materialResolver(
      {
        name: "PLA",
        manufacturer: "",
        type: "PLA",
        color: "",
        purchasePrice: "89,90",
        netWeight: "1",
        weightUnit: "KG",
        density: "",
        wasteRatePct: "",
      },
      undefined,
      { fields: {}, shouldUseNativeValidation: false, criteriaMode: "firstError" } as never,
    );
    expect(result.errors).toEqual({});
  });
});
