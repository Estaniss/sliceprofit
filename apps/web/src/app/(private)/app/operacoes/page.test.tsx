import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const list = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/server/auth/session", () => ({
  requireAccount: async () => ({ user: { id: "u" }, organization: { id: "o" }, role: "OWNER" }),
}));
vi.mock("@/server/actions/operations", () => ({ setLaborOperationStatusAction: vi.fn() }));
vi.mock("@/server/services/catalog", () => ({
  laborOperationService: { list: (...a: unknown[]) => list(...a) },
  canWrite: () => true,
}));

import LaborOperationsPage from "./page";

const base = { status: "ACTIVE" };

beforeEach(() => {
  vi.clearAllMocks();
  list.mockResolvedValue([]);
});

describe("página de operações", () => {
  it("estado vazio", async () => {
    render(await LaborOperationsPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("Nenhuma operação ativa")).toBeInTheDocument();
  });

  it("por tempo mostra minutos; valor fixo mostra reais", async () => {
    list.mockResolvedValue([
      {
        ...base,
        id: "a1111111-1111-4111-8111-111111111111",
        name: "Lixamento",
        kind: "SANDING",
        billingType: "TIME",
        defaultMinutes: "15.00",
        fixedPrice: null,
      },
      {
        ...base,
        id: "b2222222-2222-4222-8222-222222222222",
        name: "Embalar",
        kind: "PACKAGING",
        billingType: "FIXED",
        defaultMinutes: null,
        fixedPrice: "5.00",
      },
    ]);
    render(await LaborOperationsPage({ searchParams: Promise.resolve({}) }));

    const time = screen.getByRole("row", { name: /Lixamento/ });
    expect(within(time).getByText("15 min")).toBeInTheDocument();
    expect(within(time).getByText("Por tempo")).toBeInTheDocument();

    const fixed = screen.getByRole("row", { name: /Embalar/ });
    expect(within(fixed).getByText("R$ 5,00")).toBeInTheDocument();
    expect(within(fixed).getByText("Valor fixo")).toBeInTheDocument();
  });
});
