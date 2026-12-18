import { describe, expect, it } from "vitest";
import { resolveAuthRedirect, safeRedirectPath } from "./routes";

describe("safeRedirectPath", () => {
  it.each(["/app", "/app/orcamentos?id=1", "/redefinir-senha"])("aceita %s", (value) => {
    expect(safeRedirectPath(value)).toBe(value);
  });

  it.each([
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "javascript:alert(1)",
    "app",
    "",
    "/ok\nSet-Cookie: x=1",
    undefined,
    null,
    42,
  ])("rejeita %s", (value) => {
    expect(safeRedirectPath(value)).toBe("/app");
  });

  it("usa o fallback informado", () => {
    expect(safeRedirectPath("//x", "/entrar")).toBe("/entrar");
  });
});

describe("resolveAuthRedirect", () => {
  it("visitante em área privada vai para o login guardando o destino", () => {
    expect(resolveAuthRedirect("/app", false)).toBe("/entrar?next=%2Fapp");
    expect(resolveAuthRedirect("/app/x", false)).toBe("/entrar?next=%2Fapp%2Fx");
  });

  it("não confunde rotas parecidas com /app", () => {
    expect(resolveAuthRedirect("/application", false)).toBeNull();
    expect(resolveAuthRedirect("/", false)).toBeNull();
  });

  it("redefinir senha exige sessão de recuperação", () => {
    expect(resolveAuthRedirect("/redefinir-senha", false)).toBe("/recuperar-senha");
    expect(resolveAuthRedirect("/redefinir-senha", true)).toBeNull();
  });

  it("logado não volta para telas de visitante", () => {
    for (const path of ["/entrar", "/cadastrar", "/recuperar-senha"]) {
      expect(resolveAuthRedirect(path, true)).toBe("/app");
    }
    expect(resolveAuthRedirect("/app", true)).toBeNull();
  });
});
