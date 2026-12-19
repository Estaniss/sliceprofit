import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const list = vi.fn();
let role: "OWNER" | "ADMIN" | "MEMBER" = "OWNER";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/server/auth/session", () => ({
  requireAccount: async () => ({ user: { id: "u" }, organization: { id: "o" }, role }),
}));
vi.mock("@/server/actions/printers", () => ({ setPrinterStatusAction: vi.fn() }));
vi.mock("@/server/services/catalog", () => ({
  printerService: { list: (...a: unknown[]) => list(...a) },
  canWrite: (r: string) => r === "OWNER" || r === "ADMIN",
}));

import PrintersPage from "./page";

const printer = {
  id: "11111111-1111-4111-8111-111111111111",
  status: "ACTIVE",
  name: "Ender 3",
  manufacturer: "Creality",
  model: "V2",
  technology: "FDM",
  purchasePrice: "1800.50",
  lifespanHours: 5000,
  averagePowerWatts: "150.00",
  maintenanceCost: "0.00",
  maintenanceIntervalHours: null,
};

const renderPage = async (searchParams: { inativos?: string } = {}) =>
  render(await PrintersPage({ searchParams: Promise.resolve(searchParams) }));

beforeEach(() => {
  vi.clearAllMocks();
  role = "OWNER";
  list.mockResolvedValue([]);
});

describe("página de impressoras", () => {
  it("sem registros: estado vazio com chamada para cadastrar", async () => {
    await renderPage();
    expect(screen.getByText("Nenhuma impressora ativa")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cadastrar impressora" })).toHaveAttribute(
      "href",
      "/app/impressoras/nova",
    );
    expect(list).toHaveBeenCalledWith(expect.anything(), "ACTIVE");
  });

  it("lista formatada em pt-BR, com ações para quem pode escrever", async () => {
    list.mockResolvedValue([printer]);
    await renderPage();
    const row = screen.getByRole("row", { name: /Ender 3/ });
    expect(within(row).getByText("Creality · V2")).toBeInTheDocument();
    expect(within(row).getByText("R$ 1.800,50")).toBeInTheDocument();
    expect(within(row).getByText("5.000 h")).toBeInTheDocument();
    expect(within(row).getByText("150 W")).toBeInTheDocument();
    expect(within(row).getByText("Ativa")).toBeInTheDocument();
    expect(within(row).getByRole("link", { name: "Editar Ender 3" })).toHaveAttribute(
      "href",
      `/app/impressoras/${printer.id}`,
    );
    expect(within(row).getByRole("button", { name: "Desativar Ender 3" })).toBeInTheDocument();
  });

  it("MEMBER vê a lista, mas sem botões de criar/editar/desativar", async () => {
    role = "MEMBER";
    list.mockResolvedValue([printer]);
    await renderPage();
    expect(screen.getByText("Ender 3")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Nova impressora/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Editar/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Desativar/ })).toBeNull();
    expect(screen.queryByRole("columnheader", { name: "Ações" })).toBeNull();
  });

  it("MEMBER sem registros: orientação para falar com um administrador", async () => {
    role = "MEMBER";
    await renderPage();
    expect(screen.getByText(/administrador da organização/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Cadastrar impressora" })).toBeNull();
  });

  it("alterna entre ativas e todas (?inativos=1) e mostra inativas como tal", async () => {
    list.mockResolvedValue([{ ...printer, status: "INACTIVE" }]);
    await renderPage({ inativos: "1" });
    expect(list).toHaveBeenCalledWith(expect.anything(), "ALL");
    expect(screen.getByRole("link", { name: "Ocultar inativas" })).toHaveAttribute(
      "href",
      "/app/impressoras",
    );
    expect(screen.getByText("Inativa")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reativar Ender 3" })).toBeInTheDocument();
  });

  it("tecnologias SLA/MSLA aparecem em destaque discreto", async () => {
    list.mockResolvedValue([{ ...printer, technology: "SLA" }]);
    await renderPage();
    expect(screen.getByText("SLA")).toBeInTheDocument();
  });
});
