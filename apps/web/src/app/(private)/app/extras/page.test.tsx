import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const list = vi.fn();
let role: "OWNER" | "MEMBER" = "OWNER";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/server/auth/session", () => ({
  requireAccount: async () => ({ user: { id: "u" }, organization: { id: "o" }, role }),
}));
vi.mock("@/server/actions/extras", () => ({ setExtraItemStatusAction: vi.fn() }));
vi.mock("@/server/services/catalog", () => ({
  extraItemService: { list: (...a: unknown[]) => list(...a) },
  canWrite: (r: string) => r === "OWNER" || r === "ADMIN",
}));

import ExtraItemsPage from "./page";

const item = {
  id: "44444444-4444-4444-8444-444444444444",
  status: "ACTIVE",
  name: "Parafuso M3",
  category: "SCREW",
  unitLabel: "un",
  unitPrice: "0.1500",
};
const renderPage = async () => render(await ExtraItemsPage({ searchParams: Promise.resolve({}) }));

beforeEach(() => {
  vi.clearAllMocks();
  role = "OWNER";
  list.mockResolvedValue([]);
});

describe("página de extras", () => {
  it("estado vazio", async () => {
    await renderPage();
    expect(screen.getByText("Nenhum item extra ativo")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cadastrar item" })).toHaveAttribute(
      "href",
      "/app/extras/nova",
    );
  });

  it("mostra categoria traduzida e preço por unidade em pt-BR", async () => {
    list.mockResolvedValue([item]);
    await renderPage();
    const row = screen.getByRole("row", { name: /Parafuso M3/ });
    expect(within(row).getByText("Parafuso", { selector: "span" })).toBeInTheDocument();
    expect(within(row).getByText("R$ 0,15 / un")).toBeInTheDocument();
  });

  it("MEMBER só lê", async () => {
    role = "MEMBER";
    list.mockResolvedValue([item]);
    await renderPage();
    expect(screen.queryByRole("link", { name: /Editar/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Novo item/ })).toBeNull();
  });
});
