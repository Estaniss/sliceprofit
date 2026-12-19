import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrinterDto } from "@/server/services/catalog";

const createPrinterAction = vi.fn();
const updatePrinterAction = vi.fn();
vi.mock("@/server/actions/printers", () => ({
  createPrinterAction: (...a: unknown[]) => createPrinterAction(...a),
  updatePrinterAction: (...a: unknown[]) => updatePrinterAction(...a),
}));

import { PrinterForm } from "./printer-form";

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function fillValidCreate() {
  fill("Nome", "Ender 3");
  fill("Valor de compra (R$)", "1.800,50");
  fill("Vida útil (horas)", "5000");
  fill("Potência média (W)", "150");
}

const existing: PrinterDto = {
  id: "11111111-1111-4111-8111-111111111111",
  status: "ACTIVE",
  createdAt: "2026-12-18T00:00:00.000Z",
  updatedAt: "2026-12-18T00:00:00.000Z",
  name: "Prusa MK4",
  manufacturer: "Prusa",
  model: "MK4",
  technology: "FDM",
  purchasePrice: "7500.00",
  lifespanHours: 8000,
  averagePowerWatts: "120.00",
  maintenanceCost: "300.00",
  maintenanceIntervalHours: 500,
};

beforeEach(() => vi.clearAllMocks());

describe("PrinterForm (criar)", () => {
  it("converte pt-BR e envia o payload esperado pelo servidor", async () => {
    createPrinterAction.mockResolvedValue({ ok: true });
    render(<PrinterForm mode="create" />);
    fillValidCreate();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar impressora" }));

    await waitFor(() => expect(createPrinterAction).toHaveBeenCalledTimes(1));
    expect(createPrinterAction).toHaveBeenCalledWith({
      name: "Ender 3",
      manufacturer: "",
      model: "",
      technology: "FDM",
      purchasePrice: "1800.50",
      lifespanHours: 5000,
      averagePowerWatts: "150",
      maintenanceIntervalHours: null,
    });
  });

  it("mostra erros de validação e não chama o servidor", async () => {
    render(<PrinterForm mode="create" />);
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar impressora" }));
    expect(await screen.findByText("Informe o nome.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveAttribute("aria-invalid", "true");
    expect(createPrinterAction).not.toHaveBeenCalled();
  });

  it("recusa valor ambíguo (1.800) em vez de gravar R$ 1,80", async () => {
    render(<PrinterForm mode="create" />);
    fillValidCreate();
    fill("Valor de compra (R$)", "1.800");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar impressora" }));
    expect(await screen.findByText(/Valor ambíguo/)).toBeInTheDocument();
    expect(createPrinterAction).not.toHaveBeenCalled();
  });

  it("custo de manutenção exige o intervalo", async () => {
    render(<PrinterForm mode="create" />);
    fillValidCreate();
    fill("Custo de manutenção (R$, opcional)", "100");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar impressora" }));
    expect(await screen.findByText(/Informe o intervalo de manutenção/)).toBeInTheDocument();
    expect(createPrinterAction).not.toHaveBeenCalled();
  });

  it("exibe erros devolvidos pelo servidor (campo e geral)", async () => {
    createPrinterAction.mockResolvedValue({
      ok: false,
      error: "Você não tem permissão para esta ação.",
      fieldErrors: { name: ["Nome já usado."] },
    });
    render(<PrinterForm mode="create" />);
    fillValidCreate();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar impressora" }));
    expect(await screen.findByText("Nome já usado.")).toBeInTheDocument();
    expect(screen.getByText("Você não tem permissão para esta ação.")).toBeInTheDocument();
  });
});

describe("PrinterForm (editar)", () => {
  it("preenche os campos formatados em pt-BR e envia a atualização com o id", async () => {
    updatePrinterAction.mockResolvedValue({ ok: true });
    render(<PrinterForm mode="edit" printer={existing} />);

    expect(screen.getByLabelText("Nome")).toHaveValue("Prusa MK4");
    expect(screen.getByLabelText("Valor de compra (R$)")).toHaveValue("7.500,00");
    expect(screen.getByLabelText("Vida útil (horas)")).toHaveValue("8000");

    fill("Nome", "Prusa MK4S");
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(updatePrinterAction).toHaveBeenCalledTimes(1));
    expect(updatePrinterAction).toHaveBeenCalledWith(
      existing.id,
      expect.objectContaining({
        name: "Prusa MK4S",
        purchasePrice: "7500.00",
        averagePowerWatts: "120.00",
        maintenanceCost: "300.00",
        maintenanceIntervalHours: 500,
      }),
    );
    expect(createPrinterAction).not.toHaveBeenCalled();
  });
});
