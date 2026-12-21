// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as CalculatorServiceModule from "@/server/services/calculator";

const runCalculation = vi.fn();
vi.mock("@/server/auth/session", () => ({
  requireAccount: async () => ({ user: { id: "u" }, organization: { id: "o" }, role: "MEMBER" }),
}));
vi.mock("@/server/services/calculator", async () => {
  const actual = await vi.importActual<typeof CalculatorServiceModule>(
    "@/server/services/calculator",
  );
  return { ...actual, runCalculation: (...a: unknown[]) => runCalculation(...a) };
});

import { ValidationError } from "@/server/errors";
import { calculateAction } from "./calculator";

beforeEach(() => vi.clearAllMocks());

describe("calculateAction", () => {
  it("devolve os dados do serviço", async () => {
    runCalculation.mockResolvedValue({ result: { totalCost: "1.00" } });
    expect(await calculateAction({ a: 1 })).toEqual({
      ok: true,
      data: { result: { totalCost: "1.00" } },
    });
    expect(runCalculation).toHaveBeenCalledWith(expect.objectContaining({ role: "MEMBER" }), {
      a: 1,
    });
  });

  it("separa o erro geral (_form) dos erros de campo", async () => {
    runCalculation.mockRejectedValue(
      new ValidationError({ _form: ["Algo geral."], "materials.0.grams": ["Consumo inválido."] }),
    );
    expect(await calculateAction({})).toEqual({
      ok: false,
      error: "Algo geral.",
      fieldErrors: { "materials.0.grams": ["Consumo inválido."] },
    });
  });

  it("erros inesperados sobem (o Next mostra a página de erro, sem vazar detalhes)", async () => {
    runCalculation.mockRejectedValue(new Error("falha de banco com detalhes internos"));
    await expect(calculateAction({})).rejects.toThrow("falha de banco");
  });
});
