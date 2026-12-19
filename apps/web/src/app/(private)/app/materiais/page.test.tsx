import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const list = vi.fn();
let role: "OWNER" | "MEMBER" = "OWNER";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/server/auth/session", () => ({
  requireAccount: async () => ({ user: { id: "u" }, organization: { id: "o" }, role }),
}));
vi.mock("@/server/actions/materials", () => ({ setMaterialStatusAction: vi.fn() }));
vi.mock("@/server/services/catalog", () => ({
  materialService: { list: (...a: unknown[]) => list(...a) },
  canWrite: (r: string) => r === "OWNER" || r === "ADMIN",
}));

import MaterialsPage from "./page";

const material = {
  id: "22222222-2222-4222-8222-222222222222",
  status: "ACTIVE",
  name: "PLA+ Preto",
  manufacturer: "Voolt",
  type: "PLA_PLUS",
  color: "Preto",
  purchasePrice: "89.90",
  netWeight: "1.000",
  weightUnit: "KG",
  density: null,
  wasteRatePct: "5.00",
  costPerGram: "0.089900",
};

const renderPage = async (searchParams: { inativos?: string } = {}) =>
  render(await MaterialsPage({ searchParams: Promise.resolve(searchParams) }));

beforeEach(() => {
  vi.clearAllMocks();
  role = "OWNER";
  list.mockResolvedValue([]);
});

describe("página de materiais", () => {
  it("estado vazio com chamada para cadastrar", async () => {
    await renderPage();
    expect(screen.getByText("Nenhum material ativo")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cadastrar material" })).toHaveAttribute(
      "href",
      "/app/materiais/nova",
    );
  });

  it("mostra tipo PLA+, peso com unidade e o custo por grama calculado", async () => {
    list.mockResolvedValue([material]);
    await renderPage();
    const row = screen.getByRole("row", { name: /PLA\+ Preto/ });
    expect(within(row).getByText("Preto · Voolt")).toBeInTheDocument();
    expect(within(row).getByText("PLA+")).toBeInTheDocument();
    expect(within(row).getByText("R$ 89,90")).toBeInTheDocument();
    expect(within(row).getByText("1 kg")).toBeInTheDocument();
    expect(within(row).getByText("R$ 0,0899/g")).toBeInTheDocument();
    expect(within(row).getByText("5%")).toBeInTheDocument();
  });

  it("MEMBER só lê", async () => {
    role = "MEMBER";
    list.mockResolvedValue([material]);
    await renderPage();
    expect(screen.queryByRole("link", { name: /Novo material/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Editar/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Desativar/ })).toBeNull();
  });

  it("alterna inativos", async () => {
    list.mockResolvedValue([{ ...material, status: "INACTIVE" }]);
    await renderPage({ inativos: "1" });
    expect(list).toHaveBeenCalledWith(expect.anything(), "ALL");
    expect(screen.getByText("Inativo")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ocultar inativos" })).toBeInTheDocument();
  });
});
