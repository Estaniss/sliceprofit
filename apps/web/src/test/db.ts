import { randomUUID } from "node:crypto";
import { vi } from "vitest";

export const testDatabaseUrl = process.env.TEST_DATABASE_URL;

/** Testes de integração só rodam com TEST_DATABASE_URL; sem ela aparecem como "skipped". */
export const integration = testDatabaseUrl ? "run" : "skip";

export function useTestDatabase() {
  vi.stubEnv("DATABASE_URL", testDatabaseUrl ?? "");
}

export function newIdentity(label: string) {
  const userId = randomUUID();
  return { userId, email: `${label}-${userId.slice(0, 8)}@teste.dev`, name: label };
}
