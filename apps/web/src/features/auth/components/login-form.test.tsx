import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const signInAction = vi.fn();
vi.mock("@/server/actions/auth", () => ({ signInAction: (...a: unknown[]) => signInAction(...a) }));

import { LoginForm } from "./login-form";

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => vi.clearAllMocks());

describe("LoginForm", () => {
  it("mostra erros de validação e não chama o servidor", async () => {
    render(<LoginForm />);
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByText("Informe um e-mail válido.")).toBeInTheDocument();
    expect(screen.getByText("Informe sua senha.")).toBeInTheDocument();
    expect(screen.getByLabelText("E-mail")).toHaveAttribute("aria-invalid", "true");
    expect(signInAction).not.toHaveBeenCalled();
  });

  it("envia os dados (com o destino) e exibe o erro devolvido pelo servidor", async () => {
    signInAction.mockResolvedValue({ ok: false, error: "E-mail ou senha incorretos." });
    render(<LoginForm next="/app/x" />);
    fill("E-mail", "ana@exemplo.com");
    fill("Senha", "segredo");
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("E-mail ou senha incorretos.");
    expect(signInAction).toHaveBeenCalledWith({
      email: "ana@exemplo.com",
      password: "segredo",
      next: "/app/x",
    });
  });

  it("exibe o erro inicial (link inválido) vindo da página", () => {
    render(<LoginForm initialError="Link inválido ou expirado." />);
    expect(screen.getByRole("alert")).toHaveTextContent("Link inválido ou expirado.");
  });

  it("desabilita o botão enquanto envia", async () => {
    signInAction.mockReturnValue(new Promise(() => {}));
    render(<LoginForm />);
    fill("E-mail", "ana@exemplo.com");
    fill("Senha", "segredo");
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Entrando…" })).toBeDisabled());
  });
});
