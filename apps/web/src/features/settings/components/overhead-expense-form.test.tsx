import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createOverheadExpenseAction = vi.fn();
vi.mock("@/server/actions/overhead", () => ({
  createOverheadExpenseAction: (...a: unknown[]) => createOverheadExpenseAction(...a),
  updateOverheadExpenseAction: vi.fn(),
}));

import { OverheadExpenseForm } from "./overhead-expense-form";

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => vi.clearAllMocks());

describe("OverheadExpenseForm", () => {
  it("converte o valor mensal pt-BR", async () => {
    createOverheadExpenseAction.mockResolvedValue({ ok: true });
    render(<OverheadExpenseForm mode="create" />);
    fill("Despesa", "Aluguel");
    fill("Valor mensal (R$)", "1.250,00");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar despesa" }));
    await waitFor(() =>
      expect(createOverheadExpenseAction).toHaveBeenCalledWith({
        name: "Aluguel",
        monthlyAmount: "1250.00",
      }),
    );
  });

  it("recusa nome vazio, valor ambíguo e valor negativo", async () => {
    render(<OverheadExpenseForm mode="create" />);
    fill("Valor mensal (R$)", "1.250");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar despesa" }));
    expect(await screen.findByText("Informe o nome.")).toBeInTheDocument();
    expect(screen.getByText(/Valor ambíguo/)).toBeInTheDocument();
    fill("Valor mensal (R$)", "-5");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar despesa" }));
    expect(await screen.findByText(/Informe um número válido/)).toBeInTheDocument();
    expect(createOverheadExpenseAction).not.toHaveBeenCalled();
  });
});
