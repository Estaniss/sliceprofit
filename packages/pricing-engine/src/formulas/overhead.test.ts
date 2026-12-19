import { describe, expect, it } from "vitest";
import { PricingInputError } from "../errors";
import { monthlyOverheadTotal } from "./overhead";

describe("monthlyOverheadTotal", () => {
  it("soma sem erro de ponto flutuante", () => {
    expect(monthlyOverheadTotal(["0.1", "0.2"]).toString()).toBe("0.3");
    expect(monthlyOverheadTotal(["500.00", "89.90", "120.10"]).toFixed(2)).toBe("710.00");
  });

  it("lista vazia soma zero", () => {
    expect(monthlyOverheadTotal([]).toString()).toBe("0");
  });

  it.each([["-1"], ["abc"], ["Infinity"], [""]])("rejeita valor inválido (%s)", (value) => {
    expect(() => monthlyOverheadTotal(["10", value])).toThrow(PricingInputError);
  });
});
