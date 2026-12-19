import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const list = vi.fn();
const total = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/server/auth/session", () => ({
  requireAccount: async () => ({ user: { id: "u" }, organization: { id: "o" }, role: "OWNER" }),
}));
vi.mock("@/server/actions/profiles", () => ({ setPricingProfileStatusAction: vi.fn() }));
vi.mock("@/server/services/catalog", () => ({
  pricingProfileService: { list: (...a: unknown[]) => list(...a) },
  getMonthlyOverheadTotal: (...a: unknown[]) => total(...a),
  canWrite: () => true,
}));

import PricingProfilesPage from "./page";

const profile = {
  id: "55555555-5555-4555-8555-555555555555",
  status: "ACTIVE",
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

beforeEach(() => {
  vi.clearAllMocks();
  list.mockResolvedValue([profile]);
  total.mockResolvedValue("710.00");
});

describe("página de perfis de precificação", () => {
  it("mostra o total de despesas fixas vindo do motor, com link para Despesas", async () => {
    render(await PricingProfilesPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("R$ 710,00")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "despesas indiretas" })).toHaveAttribute(
      "href",
      "/app/despesas",
    );
  });

  it("resume margem, custos e só as taxas que existem", async () => {
    render(await PricingProfilesPage({ searchParams: Promise.resolve({}) }));
    const row = screen.getByRole("row", { name: /Marketplace/ });
    expect(within(row).getByText("40%")).toBeInTheDocument();
    expect(within(row).getByText("5%")).toBeInTheDocument();
    expect(within(row).getByText("R$ 30,00/h")).toBeInTheDocument();
    expect(within(row).getByText("R$ 0,95/kWh")).toBeInTheDocument();
    expect(within(row).getByText("160 h")).toBeInTheDocument();
    expect(
      within(row).getByText("Impostos 6% · Marketplace 12,5% · R$ 3,00/transação"),
    ).toBeInTheDocument();
  });

  it("sem impostos nem taxas mostra traço", async () => {
    list.mockResolvedValue([
      { ...profile, taxPct: "0.00", marketplaceFeePct: "0.00", fixedFeePerTransaction: "0.00" },
    ]);
    render(await PricingProfilesPage({ searchParams: Promise.resolve({}) }));
    expect(
      within(screen.getByRole("row", { name: /Marketplace/ })).getByText("—"),
    ).toBeInTheDocument();
  });

  it("estado vazio", async () => {
    list.mockResolvedValue([]);
    render(await PricingProfilesPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("Nenhum perfil ativo")).toBeInTheDocument();
  });
});
