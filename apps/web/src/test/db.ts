import { randomUUID } from "node:crypto";
import { vi } from "vitest";
import type { OrganizationRole } from "@/generated/prisma/client";
import type { AccountContext } from "@/server/repositories/account";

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

/** Cria usuário + organização (OWNER) como o app faz no primeiro acesso. Chamar após useTestDatabase(). */
export async function createTestAccount(label: string): Promise<AccountContext> {
  const { provisionAccount, findAccountContext } = await import("@/server/repositories/account");
  const id = newIdentity(label);
  await provisionAccount({
    userId: id.userId,
    email: id.email,
    name: id.name,
    organizationName: `Org ${label}`,
  });
  const ctx = await findAccountContext(id.userId);
  if (!ctx) throw new Error("conta de teste não provisionada");
  return ctx;
}

/** Adiciona um usuário novo à organização com o papel informado (acesso privilegiado, só em testes). */
export async function addTestMember(
  organizationId: string,
  role: OrganizationRole,
  label: string,
): Promise<AccountContext> {
  const { getDb } = await import("@/server/db/client");
  const { findAccountContext } = await import("@/server/repositories/account");
  const id = newIdentity(label);
  await getDb().user.create({ data: { id: id.userId, email: id.email, name: id.name } });
  await getDb().organizationMember.create({ data: { organizationId, userId: id.userId, role } });
  const ctx = await findAccountContext(id.userId);
  if (!ctx) throw new Error("membro de teste não encontrado");
  return ctx;
}
