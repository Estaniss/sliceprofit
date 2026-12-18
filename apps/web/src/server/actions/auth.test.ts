// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = {
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
};
const getAuthenticatedUser = vi.fn();

vi.mock("@/server/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ auth })),
}));
vi.mock("@/server/auth/session", () => ({ getAuthenticatedUser: () => getAuthenticatedUser() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

import {
  requestPasswordResetAction,
  signInAction,
  signOutAction,
  signUpAction,
  updatePasswordAction,
} from "./auth";

const signUpInput = {
  name: "Ana",
  organizationName: "Oficina 3D",
  email: "Ana@Exemplo.com",
  password: "senha-segura-1",
  confirmPassword: "senha-segura-1",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://projeto.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "chave-publica");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.exemplo.com");
});

describe("signInAction", () => {
  it("valida a entrada no servidor sem chamar o Supabase", async () => {
    const result = await signInAction({ email: "invalido", password: "" });
    expect(result).toMatchObject({ ok: false, fieldErrors: { email: expect.any(Array) } });
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("rejeita corpo que não é objeto", async () => {
    expect(await signInAction(null)).toMatchObject({ ok: false });
    expect(await signInAction("texto")).toMatchObject({ ok: false });
  });

  it("credenciais erradas: mensagem genérica", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });
    const result = await signInAction({ email: "a@b.co", password: "x" });
    expect(result).toEqual({ ok: false, error: "E-mail ou senha incorretos." });
  });

  it("sucesso redireciona para o destino interno informado", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    await expect(
      signInAction({ email: "A@b.co", password: "x", next: "/app/algo" }),
    ).rejects.toThrow("NEXT_REDIRECT:/app/algo");
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "a@b.co", password: "x" });
  });

  it.each(["https://evil.com", "//evil.com", "javascript:alert(1)"])(
    "ignora destino externo (%s) e vai para /app",
    async (next) => {
      auth.signInWithPassword.mockResolvedValue({ error: null });
      await expect(signInAction({ email: "a@b.co", password: "x", next })).rejects.toThrow(
        "NEXT_REDIRECT:/app",
      );
    },
  );
});

describe("signUpAction", () => {
  it("envia nomes como metadata e o link de confirmação para o callback", async () => {
    auth.signUp.mockResolvedValue({ data: { user: { id: "u" }, session: null }, error: null });
    const result = await signUpAction(signUpInput);
    expect(result).toEqual({ ok: true, nextStep: "confirm_email" });
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "ana@exemplo.com",
      password: "senha-segura-1",
      options: {
        data: { name: "Ana", organization_name: "Oficina 3D" },
        emailRedirectTo: "https://app.exemplo.com/auth/callback?next=%2Fapp",
      },
    });
  });

  it("com sessão imediata (confirmação desligada) vai para /app", async () => {
    auth.signUp.mockResolvedValue({
      data: { user: { id: "u" }, session: { access_token: "t" } },
      error: null,
    });
    await expect(signUpAction(signUpInput)).rejects.toThrow("NEXT_REDIRECT:/app");
  });

  it("e-mail já cadastrado devolve a mesma resposta de um cadastro novo", async () => {
    auth.signUp.mockResolvedValue({
      data: { user: { id: "fake", identities: [] }, session: null },
      error: null,
    });
    const existing = await signUpAction(signUpInput);
    auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: "user_already_exists" },
    });
    const existingWithError = await signUpAction(signUpInput);
    expect(existing).toEqual({ ok: true, nextStep: "confirm_email" });
    expect(existingWithError).toEqual(existing);
  });

  it("senha fraca e limite de envio têm mensagens próprias", async () => {
    auth.signUp.mockResolvedValue({ data: {}, error: { code: "weak_password" } });
    expect(await signUpAction(signUpInput)).toMatchObject({
      ok: false,
      error: expect.stringContaining("fraca"),
    });
    auth.signUp.mockResolvedValue({ data: {}, error: { code: "over_email_send_rate_limit" } });
    expect(await signUpAction(signUpInput)).toMatchObject({
      ok: false,
      error: expect.stringContaining("Muitas tentativas"),
    });
  });

  it("não chama o Supabase com dados inválidos", async () => {
    const result = await signUpAction({ ...signUpInput, confirmPassword: "diferente-123" });
    expect(result).toMatchObject({
      ok: false,
      fieldErrors: { confirmPassword: expect.any(Array) },
    });
    expect(auth.signUp).not.toHaveBeenCalled();
  });
});

describe("requestPasswordResetAction", () => {
  it("sempre responde ok, exista ou não a conta, e aponta o link para a troca de senha", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    expect(await requestPasswordResetAction({ email: "x@y.co" })).toEqual({ ok: true });
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("x@y.co", {
      redirectTo: "https://app.exemplo.com/auth/callback?next=%2Fredefinir-senha",
    });

    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    auth.resetPasswordForEmail.mockResolvedValue({ error: { code: "over_email_send_rate_limit" } });
    expect(await requestPasswordResetAction({ email: "x@y.co" })).toEqual({ ok: true });
    expect(JSON.stringify(log.mock.calls)).not.toContain("x@y.co");
    log.mockRestore();
  });

  it("valida o e-mail", async () => {
    expect(await requestPasswordResetAction({ email: "nao-e-email" })).toMatchObject({ ok: false });
    expect(auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });
});

describe("updatePasswordAction", () => {
  const input = { password: "nova-senha-1", confirmPassword: "nova-senha-1" };

  it("exige sessão", async () => {
    getAuthenticatedUser.mockResolvedValue(null);
    expect(await updatePasswordAction(input)).toMatchObject({
      ok: false,
      error: expect.stringContaining("Sessão expirada"),
    });
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("troca a senha e vai para /app", async () => {
    getAuthenticatedUser.mockResolvedValue({ id: "u" });
    auth.updateUser.mockResolvedValue({ error: null });
    await expect(updatePasswordAction(input)).rejects.toThrow("NEXT_REDIRECT:/app");
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "nova-senha-1" });
  });

  it("senha igual à atual: mensagem específica", async () => {
    getAuthenticatedUser.mockResolvedValue({ id: "u" });
    auth.updateUser.mockResolvedValue({ error: { code: "same_password" } });
    expect(await updatePasswordAction(input)).toMatchObject({
      ok: false,
      error: expect.stringContaining("diferente"),
    });
  });
});

describe("signOutAction", () => {
  it("encerra a sessão e volta ao login", async () => {
    auth.signOut.mockResolvedValue({ error: null });
    await expect(signOutAction()).rejects.toThrow("NEXT_REDIRECT:/entrar");
    expect(auth.signOut).toHaveBeenCalledTimes(1);
  });
});
