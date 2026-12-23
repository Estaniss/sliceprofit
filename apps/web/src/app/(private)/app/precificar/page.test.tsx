import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

let role: "OWNER" | "MEMBER" = "OWNER";
const lists = {
  printers: vi.fn(),
  materials: vi.fn(),
  operations: vi.fn(),
  extras: vi.fn(),
  profiles: vi.fn(),
};
let formOptions: unknown;

vi.mock("@/server/auth/session", () => ({
  requireAccount: async () => ({ user: { id: "u" }, organization: { id: "o" }, role }),
}));
vi.mock("@/server/services/catalog", () => ({
  printerService: { list: (...a: unknown[]) => lists.printers(...a) },
  materialService: { list: (...a: unknown[]) => lists.materials(...a) },
  laborOperationService: { list: (...a: unknown[]) => lists.operations(...a) },
  extraItemService: { list: (...a: unknown[]) => lists.extras(...a) },
  pricingProfileService: { list: (...a: unknown[]) => lists.profiles(...a) },
  getMonthlyOverheadTotal: async () => "800.00",
  canWrite: (r: string) => r === "OWNER" || r === "ADMIN",
}));
vi.mock("@/features/calculator/components/calculator-form", () => ({
  CalculatorForm: ({ options }: { options: unknown }) => {
    formOptions = options;
    return <div data-testid="calculator-form" />;
  },
}));

import CalculatorPage from "./page";

const printer = { id: "p1", name: "Ender 3", technology: "FDM", status: "ACTIVE" };
const material = {
  id: "m1",
  name: "PLA",
  type: "PLA",
  costPerGram: "0.089900",
  purchasePrice: "89.90",
};
const profile = {
  id: "f1",
  name: "Venda direta",
  profitMarginPct: "30.00",
  failureRatePct: "0.00",
  laborHourlyRate: "30.00",
  energyTariffKwh: "0.8000",
  productiveHoursPerMonth: "160.00",
  taxPct: "6.00",
  marketplaceFeePct: "0.00",
  paymentFeePct: "4.00",
  fixedFeePerTransaction: "0.00",
  name2: "x",
};

beforeEach(() => {
  role = "OWNER";
  formOptions = undefined;
  lists.printers.mockResolvedValue([printer]);
  lists.materials.mockResolvedValue([material]);
  lists.operations.mockResolvedValue([]);
  lists.extras.mockResolvedValue([]);
  lists.profiles.mockResolvedValue([profile]);
});

describe("página Precificar", () => {
  it("com os cadastros mínimos, mostra o formulário com as opções e o total de despesas", async () => {
    render(await CalculatorPage());
    expect(screen.getByTestId("calculator-form")).toBeInTheDocument();
    expect(formOptions).toMatchObject({
      printers: [{ id: "p1", name: "Ender 3", technology: "FDM" }],
      materials: [{ id: "m1", name: "PLA", type: "PLA", costPerGram: "0.089900" }],
      monthlyFixedExpenses: "800.00",
    });
  });

  it("só impressora SLA/MSLA conta como faltando impressora FDM", async () => {
    lists.printers.mockResolvedValue([{ ...printer, technology: "SLA" }]);
    render(await CalculatorPage());
    expect(screen.queryByTestId("calculator-form")).toBeNull();
    expect(screen.getByText("Faltam cadastros para precificar")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cadastrar uma impressora FDM" })).toHaveAttribute(
      "href",
      "/app/impressoras/nova",
    );
  });

  it("lista tudo o que falta, com links para quem pode cadastrar", async () => {
    lists.printers.mockResolvedValue([]);
    lists.materials.mockResolvedValue([]);
    lists.profiles.mockResolvedValue([]);
    render(await CalculatorPage());
    expect(screen.getByRole("link", { name: "Cadastrar um material" })).toHaveAttribute(
      "href",
      "/app/materiais/nova",
    );
    expect(
      screen.getByRole("link", { name: "Cadastrar um perfil de precificação" }),
    ).toHaveAttribute("href", "/app/perfis/nova");
  });

  it("MEMBER vê o que falta, mas sem links de cadastro", async () => {
    role = "MEMBER";
    lists.materials.mockResolvedValue([]);
    render(await CalculatorPage());
    expect(screen.getByText(/administrador da organização/)).toHaveTextContent("um material");
    expect(screen.queryByRole("link", { name: /Cadastrar/ })).toBeNull();
  });
});
