// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  delete (globalThis as { db?: unknown }).db;
});

describe("getDb", () => {
  it("falha de forma explícita quando DATABASE_URL não está configurada", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const { getDb } = await import("./client");
    expect(() => getDb()).toThrowError(/DATABASE_URL/);
  });

  it("cria o cliente sem conectar e reaproveita a mesma instância", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://user:pass@localhost:5432/db");
    const { getDb } = await import("./client");
    const first = getDb();
    expect(typeof first.$disconnect).toBe("function");
    expect(getDb()).toBe(first);
    await first.$disconnect();
  });
});
