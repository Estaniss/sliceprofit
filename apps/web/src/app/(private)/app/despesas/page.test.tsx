import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const list = vi.fn();
const total = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/server/auth/session", () => ({
  requireAccount: async () => ({ user: { id: "u" }, organization: { id: "o" }, role: "OWNER" }),
}));
vi.mock("@/server/actions/overhead", () => ({ setOverheadExpenseStatusAction: vi.fn() }));
vi.mock("@/server/services/catalog", () => ({
  overheadExpenseService: { list: (...a: unknown[]) => list(...a) },
  getMonthlyOverheadTotal: (...a: unknown[]) => total(...a),
  canWrite: () => true,
}));

import OverheadExpensesPage from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  list.mockResolvedValue([]);
  total.mockResolvedValue("0.00");
});

describe("página de despesas indiretas", () => {
  it("estado vazio com total zerado", async () => {
    render(await OverheadExpensesPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("Nenhuma despesa ativa")).toBeInTheDocument();
    expect(screen.getByText("R$ 0,00")).toBeInTheDocument();
  });

  it("lista despesas e mostra o total mensal das ativas", async () => {
    list.mockResolvedValue([
      {
        id: "66666666-6666-4666-8666-666666666666",
        status: "ACTIVE",
        name: "Aluguel",
        monthlyAmount: "500.00",
      },
      {
        id: "77777777-7777-4777-8777-777777777777",
        status: "ACTIVE",
        name: "Internet",
        monthlyAmount: "210.00",
      },
    ]);
    total.mockResolvedValue("710.00");
    render(await OverheadExpensesPage({ searchParams: Promise.resolve({}) }));
    expect(
      within(screen.getByRole("row", { name: /Aluguel/ })).getByText("R$ 500,00"),
    ).toBeInTheDocument();
    expect(screen.getByText("R$ 710,00")).toBeInTheDocument();
  });
});
