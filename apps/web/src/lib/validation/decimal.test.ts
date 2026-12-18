import { describe, expect, it } from "vitest";
import { z } from "zod";
import { decimalString, optionalDecimalString, optionalText } from "./decimal";

const money = decimalString({ label: "Preço", integerDigits: 4, scale: 2, min: "0" });

describe("decimalString", () => {
  it.each(["0", "10", "89.90", "0.5", "9999.99", "007"])("aceita %s e mantém o texto", (value) => {
    expect(money.parse(value)).toBe(value);
  });

  it.each([
    ["-1", /apenas números/],
    ["1,5", /apenas números/],
    ["1e3", /apenas números/],
    ["abc", /apenas números/],
    ["", /apenas números/],
    ["1.234", /no máximo 2 casas/],
    ["10000", /muito alto/],
  ])("rejeita %s", (value, message) => {
    const result = money.safeParse(value);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(message);
  });

  it("rejeita número JS (dinheiro não entra como Number)", () => {
    expect(money.safeParse(12.5).success).toBe(false);
  });

  it("respeita mínimo exclusivo e máximo exclusivo", () => {
    const strict = decimalString({
      label: "Taxa",
      integerDigits: 3,
      scale: 2,
      min: "0",
      minExclusive: true,
      max: "100",
      maxExclusive: true,
    });
    expect(strict.safeParse("0").success).toBe(false);
    expect(strict.safeParse("0.01").success).toBe(true);
    expect(strict.safeParse("99.99").success).toBe(true);
    expect(strict.safeParse("100").success).toBe(false);
  });
});

describe("opcionais", () => {
  const schema = z.object({
    note: optionalText(5, "Obs"),
    density: optionalDecimalString({
      label: "Densidade",
      integerDigits: 2,
      scale: 2,
      min: "0",
      minExclusive: true,
    }),
  });

  it("vazio, espaços e ausente viram null", () => {
    expect(schema.parse({ note: "  ", density: "" })).toEqual({ note: null, density: null });
    expect(schema.parse({})).toEqual({ note: null, density: null });
  });

  it("valida quando preenchido", () => {
    expect(schema.parse({ note: " ok ", density: "1.24" })).toEqual({
      note: "ok",
      density: "1.24",
    });
    expect(schema.safeParse({ note: "muito longo" }).success).toBe(false);
    expect(schema.safeParse({ density: "0" }).success).toBe(false);
    expect(schema.safeParse({ density: "x" }).success).toBe(false);
  });
});
