// @vitest-environment node
import { describe, expect, it } from "vitest";
import { EnvValidationError, parseServerEnv } from "./schema";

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
