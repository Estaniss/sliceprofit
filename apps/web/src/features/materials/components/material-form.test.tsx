import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MaterialDto } from "@/server/services/catalog";

const createMaterialAction = vi.fn();
const updateMaterialAction = vi.fn();
vi.mock("@/server/actions/materials", () => ({
  createMaterialAction: (...a: unknown[]) => createMaterialAction(...a),
  updateMaterialAction: (...a: unknown[]) => updateMaterialAction(...a),
}));

import { MaterialForm } from "./material-form";

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => vi.clearAllMocks());

describe("MaterialForm", () => {
  it("rolo de 1 kg a R$ 89,90: converte e omite o desperdício vazio (vale o padrão)", async () => {
    createMaterialAction.mockResolvedValue({ ok: true });
    render(<MaterialForm mode="create" />);
    fill("Nome", "PLA Branco");
    fill("Preço de compra (R$)", "89,90");
    fill("Peso líquido", "1");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar material" }));

    await waitFor(() => expect(createMaterialAction).toHaveBeenCalledTimes(1));
    expect(createMaterialAction).toHaveBeenCalledWith({
      name: "PLA Branco",
      manufacturer: "",
      type: "PLA",
      color: "",
      purchasePrice: "89.90",
      netWeight: "1",
      weightUnit: "KG",
      density: "",
    });
  });

  it("peso e desperdício com vírgula; unidade escolhida", async () => {
    createMaterialAction.mockResolvedValue({ ok: true });
    render(<MaterialForm mode="create" />);
    fill("Nome", "PETG");
    fill("Tipo", "PETG");
    fill("Preço de compra (R$)", "120");
    fill("Peso líquido", "500");
    fill("Unidade", "G");
    fill("Taxa de desperdício (%)", "7,5");
    fill("Densidade (g/cm³, opcional)", "1,27");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar material" }));

    await waitFor(() => expect(createMaterialAction).toHaveBeenCalledTimes(1));
    expect(createMaterialAction).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "PETG",
        weightUnit: "G",
        netWeight: "500",
        wasteRatePct: "7.5",
        density: "1.27",
      }),
    );
  });

  it("desperdício de 100% é recusado antes de enviar", async () => {
    render(<MaterialForm mode="create" />);
    fill("Nome", "PLA");
    fill("Preço de compra (R$)", "89,90");
    fill("Peso líquido", "1");
    fill("Taxa de desperdício (%)", "100");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar material" }));
    expect(await screen.findByText(/menor que 100/)).toBeInTheDocument();
    expect(createMaterialAction).not.toHaveBeenCalled();
  });

  it("edição: mostra o tipo PLA+ e preenche em pt-BR", async () => {
    const material: MaterialDto = {
      id: "22222222-2222-4222-8222-222222222222",
      status: "ACTIVE",
      createdAt: "2026-12-18T00:00:00.000Z",
      updatedAt: "2026-12-18T00:00:00.000Z",
      name: "PLA+ Preto",
      manufacturer: null,
      type: "PLA_PLUS",
      color: "Preto",
      purchasePrice: "1234.50",
      netWeight: "1.000",
      weightUnit: "KG",
      density: null,
      wasteRatePct: "5.00",
      costPerGram: "1.234500",
    };
    updateMaterialAction.mockResolvedValue({ ok: true });
    render(<MaterialForm mode="edit" material={material} />);
    expect(screen.getByLabelText("Tipo")).toHaveValue("PLA_PLUS");
    expect(screen.getByLabelText("Preço de compra (R$)")).toHaveValue("1.234,50");
    expect(screen.getByLabelText("Peso líquido")).toHaveValue("1");
    expect(screen.getByLabelText("Taxa de desperdício (%)")).toHaveValue("5");

    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() =>
      expect(updateMaterialAction).toHaveBeenCalledWith(
        material.id,
        expect.objectContaining({ purchasePrice: "1234.50", wasteRatePct: "5" }),
      ),
    );
  });
});
