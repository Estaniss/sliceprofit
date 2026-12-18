import { describe, expect, it } from "vitest";
import { forgotPasswordSchema, loginSchema, resetPasswordSchema, signUpSchema } from "./schemas";

const validSignUp = {
  name: "Ana",
  organizationName: "Oficina 3D",
  email: "ana@exemplo.com",
  password: "senha-segura-1",
  confirmPassword: "senha-segura-1",
};

describe("schemas de autenticação", () => {
  it("normaliza e-mail (espaços e maiúsculas)", () => {
    expect(forgotPasswordSchema.parse({ email: "  ANA@Exemplo.COM " }).email).toBe(
      "ana@exemplo.com",
    );
  });

  it("rejeita e-mail inválido", () => {
    expect(forgotPasswordSchema.safeParse({ email: "ana@" }).success).toBe(false);
  });

  it("login exige senha preenchida", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });

  it("cadastro válido passa", () => {
    expect(signUpSchema.safeParse(validSignUp).success).toBe(true);
  });

  it.each([
    ["senha curta", { password: "1234567", confirmPassword: "1234567" }],
    ["senha acima de 72", { password: "a".repeat(73), confirmPassword: "a".repeat(73) }],
    ["nome vazio", { name: "   " }],
    ["organização vazia", { organizationName: "" }],
    ["organização longa", { organizationName: "x".repeat(121) }],
  ])("cadastro rejeita %s", (_label, override) => {
    expect(signUpSchema.safeParse({ ...validSignUp, ...override }).success).toBe(false);
  });

  it("aponta a confirmação de senha divergente no campo certo", () => {
    const result = signUpSchema.safeParse({ ...validSignUp, confirmPassword: "outra-coisa-1" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });

  it("redefinição valida tamanho e confirmação", () => {
    expect(
      resetPasswordSchema.safeParse({ password: "novasenha1", confirmPassword: "novasenha1" })
        .success,
    ).toBe(true);
    expect(
      resetPasswordSchema.safeParse({ password: "novasenha1", confirmPassword: "x" }).success,
    ).toBe(false);
  });
});
