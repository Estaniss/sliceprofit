import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PricingProfileDto } from "@/server/services/catalog";

const createPricingProfileAction = vi.fn();
const updatePricingProfileAction = vi.fn();
vi.mock("@/server/actions/profiles", () => ({
  createPricingProfileAction: (...a: unknown[]) => createPricingProfileAction(...a),
  updatePricingProfileAction: (...a: unknown[]) => updatePricingProfileAction(...a),
}));

import { PricingProfileForm } from "./pricing-profile-form";

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function fillRequired() {
  fill("Nome do perfil", "Venda direta");
  fill("Custo/hora de mão de obra (R$)", "30,00");
  fill("Tarifa de energia (R$/kWh)", "0,95");
  fill("Horas produtivas por mês", "160");
  fill("Margem de lucro (%)", "40");
}

beforeEach(() => vi.clearAllMocks());

describe("PricingProfileForm", () => {
  it("envia só o necessário: impostos e taxas vazios valem o padrão (nada é presumido)", async () => {
    createPricingProfileAction.mockResolvedValue({ ok: true });
    render(<PricingProfileForm mode="create" />);
    fillRequired();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar perfil" }));
    await waitFor(() => expect(createPricingProfileAction).toHaveBeenCalledTimes(1));
    expect(createPricingProfileAction).toHaveBeenCalledWith({
      name: "Venda direta",
      laborHourlyRate: "30.00",
      energyTariffKwh: "0.95",
      productiveHoursPerMonth: "160",
      profitMarginPct: "40",
    });
  });

  it("margem + impostos + taxas ≥ 100% é recusado antes de enviar", async () => {
    render(<PricingProfileForm mode="create" />);
    fillRequired();
    fill("Margem de lucro (%)", "60");
    fill("Impostos (%)", "30");
    fill("Taxa de marketplace (%)", "5");
    fill("Taxa de pagamento (%)", "5");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar perfil" }));
    expect(await screen.findByText(/devem somar menos de 100%/)).toBeInTheDocument();
    expect(createPricingProfileAction).not.toHaveBeenCalled();
  });

  it("taxa de falha de 100% é recusada", async () => {
    render(<PricingProfileForm mode="create" />);
    fillRequired();
    fill("Taxa de falha (%)", "100");
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar perfil" }));
    expect(await screen.findByText(/menor que 100/)).toBeInTheDocument();
    expect(createPricingProfileAction).not.toHaveBeenCalled();
  });

  it("edição: valores preenchidos em pt-BR e atualização com o id", async () => {
    const profile: PricingProfileDto = {
      id: "33333333-3333-4333-8333-333333333333",
      status: "ACTIVE",
      createdAt: "2026-12-19T00:00:00.000Z",
      updatedAt: "2026-12-19T00:00:00.000Z",
      name: "Marketplace",
      profitMarginPct: "40.00",
      failureRatePct: "5.00",
      laborHourlyRate: "30.00",
      energyTariffKwh: "0.9500",
      productiveHoursPerMonth: "160.00",
      taxPct: "6.00",
      marketplaceFeePct: "12.50",
      paymentFeePct: "0.00",
      fixedFeePerTransaction: "3.00",
    };
    updatePricingProfileAction.mockResolvedValue({ ok: true });
    render(<PricingProfileForm mode="edit" profile={profile} />);

    expect(screen.getByLabelText("Margem de lucro (%)")).toHaveValue("40");
    expect(screen.getByLabelText("Tarifa de energia (R$/kWh)")).toHaveValue("0,95");
    expect(screen.getByLabelText("Custo/hora de mão de obra (R$)")).toHaveValue("30,00");
    expect(screen.getByLabelText("Taxa de marketplace (%)")).toHaveValue("12,5");
    expect(screen.getByLabelText("Taxa fixa por transação (R$)")).toHaveValue("3,00");

    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(updatePricingProfileAction).toHaveBeenCalledTimes(1));
    expect(updatePricingProfileAction).toHaveBeenCalledWith(
      profile.id,
      expect.objectContaining({
        marketplaceFeePct: "12.5",
        energyTariffKwh: "0.95",
        fixedFeePerTransaction: "3.00",
      }),
    );
  });
});
