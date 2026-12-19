import { describe, expect, it } from "vitest";
import { formatBRL, formatDecimalPtBR, parseDecimalInput } from "./number";

const ok = (value: string) => ({ ok: true, value });

describe("parseDecimalInput", () => {
  it.each([
    ["89,90", "89.90"],
    ["1.234,56", "1234.56"],
    ["1.234.567,8", "1234567.8"],
    ["12", "12"],
    ["0,5", "0.5"],
    [",5", "0.5"],
    ["10,", "10"],
    ["89.90", "89.90"],
    ["1.5", "1.5"],
    ["0.0899", "0.0899"],
    ["0.500", "0.500"],
    ["1.2345", "1.2345"],
    ["1.234.567", "1234567"],
    ["R$ 1.800,00", "1800.00"],
    ["  42  ", "42"],
  ])("%s → %s", (input, expected) => {
    expect(parseDecimalInput(input)).toEqual(ok(expected));
  });

  it("vazio continua vazio (obrigatoriedade é do schema)", () => {
    expect(parseDecimalInput("")).toEqual(ok(""));
    expect(parseDecimalInput("   ")).toEqual(ok(""));
  });

  it.each(["1.800", "10.500", "100.000"])(
    "recusa %s como ambíguo (milhar ou decimal?)",
    (input) => {
      const result = parseDecimalInput(input);
      expect(result.ok).toBe(false);
      expect(!result.ok && result.message).toMatch(/ambíguo/);
    },
  );

  it.each(["abc", "1,2,3", "1.2,3.4", "1.23.4", "12a", "-5", "1e3", ".", ",", "1..2", "1.800,5,0"])(
    "recusa %s",
    (input) => {
      expect(parseDecimalInput(input).ok).toBe(false);
    },
  );

  it("não perde precisão em valores grandes (sem Number)", () => {
    expect(parseDecimalInput("9.999.999.999,99")).toEqual(ok("9999999999.99"));
    expect(parseDecimalInput("0,1234567890123456789")).toEqual(ok("0.1234567890123456789"));
  });
});

describe("formatDecimalPtBR / formatBRL", () => {
  it("agrupa milhares e usa vírgula", () => {
    expect(formatDecimalPtBR("1800.00")).toBe("1.800,00");
    expect(formatDecimalPtBR("1234567.5")).toBe("1.234.567,5");
    expect(formatDecimalPtBR("999")).toBe("999");
    expect(formatDecimalPtBR("0.5")).toBe("0,5");
  });

  it("minFraction apara zeros à direita mantendo o mínimo", () => {
    expect(formatDecimalPtBR("0.089900", 2)).toBe("0,0899");
    expect(formatDecimalPtBR("1.000", 0)).toBe("1");
    expect(formatDecimalPtBR("500.000", 0)).toBe("500");
    expect(formatDecimalPtBR("10.5", 2)).toBe("10,50");
  });

  it("vazio/nulo viram texto vazio", () => {
    expect(formatDecimalPtBR(null)).toBe("");
    expect(formatDecimalPtBR(undefined)).toBe("");
    expect(formatBRL(null)).toBe("");
  });

  it("formatBRL", () => {
    expect(formatBRL("89.90")).toBe("R$ 89,90");
    expect(formatBRL("1800")).toBe("R$ 1.800,00");
    expect(formatBRL("0.089900", 2)).toBe("R$ 0,0899");
  });

  it("ida e volta: o que é exibido é aceito de volta pelo parser", () => {
    for (const value of ["1800.00", "0.0899", "1234567.5", "42"]) {
      expect(parseDecimalInput(formatDecimalPtBR(value))).toEqual(ok(value));
    }
  });
});
