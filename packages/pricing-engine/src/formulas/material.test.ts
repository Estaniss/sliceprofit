import { describe, expect, it } from "vitest";
import { PricingInputError } from "../errors";
import { materialCostPerGram, weightInGrams } from "./material";

describe("weightInGrams", () => {
  it("converte kg para gramas e mantém gramas", () => {
    expect(weightInGrams("1", "KG").toString()).toBe("1000");
    expect(weightInGrams("0.75", "KG").toString()).toBe("750");
    expect(weightInGrams("500", "G").toString()).toBe("500");
  });

  it.each(["0", "-1", "abc", "", "Infinity", "NaN"])("rejeita peso inválido (%s)", (value) => {
    expect(() => weightInGrams(value, "G")).toThrow(PricingInputError);
  });
});

describe("materialCostPerGram", () => {
  it("rolo de 1 kg a R$ 89,90 custa R$ 0,0899 por grama (exato)", () => {
    expect(
      materialCostPerGram({ purchasePrice: "89.90", netWeight: "1", unit: "KG" }).toString(),
    ).toBe("0.0899");
  });

  it("rolo de 500 g a R$ 50 custa R$ 0,10 por grama", () => {
    expect(
      materialCostPerGram({ purchasePrice: "50", netWeight: "500", unit: "G" }).toString(),
    ).toBe("0.1");
  });

  it("não sofre erro de ponto flutuante (0.1 + 0.2 não vira 0.30000000000000004)", () => {
    expect(
      materialCostPerGram({ purchasePrice: "0.3", netWeight: "1", unit: "G" }).toString(),
    ).toBe("0.3");
  });

  it("mantém precisão em divisões não exatas", () => {
    const cost = materialCostPerGram({ purchasePrice: "100", netWeight: "3", unit: "G" });
    expect(cost.toFixed(6)).toBe("33.333333");
    expect(cost.times(3).toFixed(2)).toBe("100.00");
  });

  it("preço zero é permitido; negativo não", () => {
    expect(materialCostPerGram({ purchasePrice: "0", netWeight: "1", unit: "KG" }).isZero()).toBe(
      true,
    );
    expect(() => materialCostPerGram({ purchasePrice: "-1", netWeight: "1", unit: "KG" })).toThrow(
      PricingInputError,
    );
  });
});
