import { describe, expect, it } from "vitest";
import { QUOTE_STATUSES, QUOTE_TRANSITIONS, saveQuoteSchema, updateQuoteSchema } from "./schemas";

describe("transições de status", () => {
  it("todo status tem regra e só leva a status válidos", () => {
    for (const status of QUOTE_STATUSES) {
      expect(QUOTE_TRANSITIONS[status]).toBeDefined();
      for (const next of QUOTE_TRANSITIONS[status]) {
        expect(QUOTE_STATUSES).toContain(next);
        expect(next).not.toBe(status);
      }
    }
  });

  it("rascunho só vai para enviado; decidido só reabre como enviado", () => {
    expect(QUOTE_TRANSITIONS.DRAFT).toEqual(["SENT"]);
    expect(QUOTE_TRANSITIONS.APPROVED).toEqual(["SENT"]);
    expect(QUOTE_TRANSITIONS.REJECTED).toEqual(["SENT"]);
    expect([...QUOTE_TRANSITIONS.SENT].sort()).toEqual(["APPROVED", "DRAFT", "REJECTED"]);
  });
});

describe("saveQuoteSchema", () => {
  it("campos opcionais vazios viram null; cálculo passa adiante sem validação (o serviço valida)", () => {
    const parsed = saveQuoteSchema.parse({
      calculation: { qualquer: 1 },
      title: " ",
      customerId: "",
      finalUnitPrice: "",
      notes: "",
    });
    expect(parsed).toEqual({
      calculation: { qualquer: 1 },
      title: null,
      customerId: null,
      finalUnitPrice: null,
      notes: null,
    });
  });

  it("preço final com no máximo 2 casas; cliente precisa ser UUID", () => {
    expect(saveQuoteSchema.safeParse({ calculation: {}, finalUnitPrice: "10.505" }).success).toBe(
      false,
    );
    expect(saveQuoteSchema.safeParse({ calculation: {}, finalUnitPrice: "10,50" }).success).toBe(
      false,
    );
    expect(saveQuoteSchema.safeParse({ calculation: {}, customerId: "abc" }).success).toBe(false);
    expect(saveQuoteSchema.parse({ calculation: {}, finalUnitPrice: "10.50" }).finalUnitPrice).toBe(
      "10.50",
    );
  });

  it("updateQuoteSchema", () => {
    expect(updateQuoteSchema.parse({ title: "Novo", customerId: null })).toEqual({
      title: "Novo",
      customerId: null,
    });
    expect(updateQuoteSchema.safeParse({ customerId: "x" }).success).toBe(false);
  });
});
