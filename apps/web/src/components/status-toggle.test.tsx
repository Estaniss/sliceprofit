import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import { StatusToggle } from "./status-toggle";

beforeEach(() => vi.clearAllMocks());

describe("StatusToggle", () => {
  it("ativo → pede INACTIVE e atualiza a lista", async () => {
    const action = vi.fn().mockResolvedValue({ ok: true });
    render(<StatusToggle id="x" status="ACTIVE" label="Ender 3" action={action} />);
    fireEvent.click(screen.getByRole("button", { name: "Desativar Ender 3" }));
    await waitFor(() => expect(action).toHaveBeenCalledWith("x", "INACTIVE"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("inativo → pede ACTIVE", async () => {
    const action = vi.fn().mockResolvedValue({ ok: true });
    render(<StatusToggle id="x" status="INACTIVE" label="Ender 3" action={action} />);
    fireEvent.click(screen.getByRole("button", { name: "Reativar Ender 3" }));
    await waitFor(() => expect(action).toHaveBeenCalledWith("x", "ACTIVE"));
  });

  it("mostra o erro e não atualiza quando a ação falha", async () => {
    const action = vi
      .fn()
      .mockResolvedValue({ ok: false, error: "Você não tem permissão para esta ação." });
    render(<StatusToggle id="x" status="ACTIVE" label="Ender 3" action={action} />);
    fireEvent.click(screen.getByRole("button", { name: "Desativar Ender 3" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("permissão");
    expect(refresh).not.toHaveBeenCalled();
  });
});
