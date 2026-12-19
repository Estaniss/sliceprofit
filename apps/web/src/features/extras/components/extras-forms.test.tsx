import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createExtraItemAction = vi.fn();
const createLaborOperationAction = vi.fn();
vi.mock("@/server/actions/extras", () => ({
  createExtraItemAction: (...a: unknown[]) => createExtraItemAction(...a),
  updateExtraItemAction: vi.fn(),
}));
vi.mock("@/server/actions/operations", () => ({
  createLaborOperationAction: (...a: unknown[]) => createLaborOperationAction(...a),
  updateLaborOperationAction: vi.fn(),
}));

import { ExtraItemForm } from "./extra-item-form";
import { LaborOperationForm } from "./labor-operation-form";

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => vi.clearAllMocks());

describe("ExtraItemForm", () => {
  it("converte o preço pt-BR e mantém a unidade padrão", async () => {
    createExtraItemAction.mockResolvedValue({ ok: true });
    render(<ExtraItemForm mode="create" />);
    fill("Nome", "Parafuso M3");
    fill("Preço por unidade (R$)", "0,1234");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar item" }));
    await waitFor(() => expect(createExtraItemAction).toHaveBeenCalledTimes(1));
    expect(createExtraItemAction).toHaveBeenCalledWith({
      name: "Parafuso M3",
      category: "SCREW",
      unitLabel: "un",
      unitPrice: "0.1234",
    });
  });

  it("recusa mais de 4 casas decimais", async () => {
    render(<ExtraItemForm mode="create" />);
    fill("Nome", "Ímã");
    fill("Preço por unidade (R$)", "0,12345");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar item" }));
    expect(await screen.findByText(/no máximo 4 casas/)).toBeInTheDocument();
    expect(createExtraItemAction).not.toHaveBeenCalled();
  });
});

describe("LaborOperationForm", () => {
  it("por tempo (padrão): mostra minutos, esconde valor fixo e envia fixedPrice vazio", async () => {
    createLaborOperationAction.mockResolvedValue({ ok: true });
    render(<LaborOperationForm mode="create" />);
    expect(screen.getByLabelText("Tempo padrão (minutos)")).toBeInTheDocument();
    expect(screen.queryByLabelText("Valor fixo (R$)")).toBeNull();

    fill("Nome", "Lixamento");
    fill("Tempo padrão (minutos)", "15");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar operação" }));
    await waitFor(() => expect(createLaborOperationAction).toHaveBeenCalledTimes(1));
    expect(createLaborOperationAction).toHaveBeenCalledWith({
      name: "Lixamento",
      kind: "PREPARATION",
      billingType: "TIME",
      defaultMinutes: "15",
      fixedPrice: "",
    });
  });

  it("trocar para valor fixo troca o campo e limpa o que ficou escondido", async () => {
    createLaborOperationAction.mockResolvedValue({ ok: true });
    render(<LaborOperationForm mode="create" />);
    fill("Nome", "Embalagem");
    fill("Tempo padrão (minutos)", "10");

    fill("Forma de cobrança", "FIXED");
    expect(screen.queryByLabelText("Tempo padrão (minutos)")).toBeNull();
    fill("Valor fixo (R$)", "5,00");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar operação" }));

    await waitFor(() => expect(createLaborOperationAction).toHaveBeenCalledTimes(1));
    expect(createLaborOperationAction).toHaveBeenCalledWith(
      expect.objectContaining({ billingType: "FIXED", fixedPrice: "5.00", defaultMinutes: "" }),
    );
  });

  it("voltar para tempo não traz de volta o valor digitado antes", () => {
    render(<LaborOperationForm mode="create" />);
    fill("Forma de cobrança", "FIXED");
    fill("Valor fixo (R$)", "9,90");
    fill("Forma de cobrança", "TIME");
    expect(screen.getByLabelText("Tempo padrão (minutos)")).toHaveValue("");
    fill("Forma de cobrança", "FIXED");
    expect(screen.getByLabelText("Valor fixo (R$)")).toHaveValue("");
  });

  it("por tempo sem minutos mostra o erro e não envia", async () => {
    render(<LaborOperationForm mode="create" />);
    fill("Nome", "Lixamento");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar operação" }));
    expect(await screen.findByText("Informe o tempo padrão (min).")).toBeInTheDocument();
    expect(createLaborOperationAction).not.toHaveBeenCalled();
  });
});
