// @vitest-environment node
import { describe, expect, it } from "vitest";
import { EnvValidationError, parseServerEnv, parseSupabaseEnv } from "./schema";

const validUrl = "postgresql://user:senha-secreta@localhost:5432/db";

describe("parseServerEnv", () => {
  it("aceita uma DATABASE_URL PostgreSQL válida", () => {
    expect(parseServerEnv({ DATABASE_URL: validUrl }).DATABASE_URL).toBe(validUrl);
  });

  it("rejeita variável ausente informando o nome", () => {
    expect(() => parseServerEnv({})).toThrowError(EnvValidationError);
    expect(() => parseServerEnv({})).toThrowError(/DATABASE_URL/);
  });

  it("rejeita URL que não seja PostgreSQL sem vazar o valor", () => {
    const secret = "mysql://root:segredo-que-nao-pode-vazar@host/db";
    let message = "";
    try {
      parseServerEnv({ DATABASE_URL: secret });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("DATABASE_URL");
    expect(message).not.toContain("segredo-que-nao-pode-vazar");
  });
});

describe("parseSupabaseEnv", () => {
  const valid = {
    NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "chave-publica",
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  };

  it("aceita configuração completa", () => {
    expect(parseSupabaseEnv(valid).NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
  });

  it("lista os nomes das variáveis ausentes, sem valores", () => {
    expect(() => parseSupabaseEnv({ NEXT_PUBLIC_SUPABASE_URL: "nao-e-url-secreta" })).toThrowError(
      /NEXT_PUBLIC_SUPABASE_ANON_KEY.*NEXT_PUBLIC_APP_URL|NEXT_PUBLIC_SUPABASE_URL/,
    );
    try {
      parseSupabaseEnv({ NEXT_PUBLIC_SUPABASE_URL: "nao-e-url-secreta" });
    } catch (error) {
      expect((error as Error).message).not.toContain("nao-e-url-secreta");
    }
  });
});
