import "server-only";
import type { OrganizationRole } from "@/generated/prisma/client";
import { getDb } from "@/server/db/client";
import { withTenant } from "@/server/db/tenant";

export type AccountContext = {
  user: { id: string; email: string; name: string };
  organization: { id: string; name: string };
  role: OrganizationRole;
};

/** Lê o contexto do usuário COM RLS (como o próprio usuário). Null se ainda não provisionado. */
export async function findAccountContext(userId: string): Promise<AccountContext | null> {
  return withTenant(userId, async (tx) => {
    const membership = await tx.organizationMember.findFirst({
      where: { userId },
      orderBy: { createdAt: "asc" },
      include: { organization: true, user: true },
    });
    if (!membership) return null;
    return {
      user: {
        id: membership.user.id,
        email: membership.user.email,
        name: membership.user.name,
      },
      organization: { id: membership.organization.id, name: membership.organization.name },
      role: membership.role,
    };
  });
}

export type ProvisionAccountInput = {
  userId: string;
  email: string;
  name: string;
  organizationName: string;
};

/**
 * Cria perfil, organização e vínculo OWNER para um usuário já autenticado. Idempotente e seguro
 * contra concorrência (lock por usuário). Acesso privilegiado (ignora RLS): é o único ponto que
 * cria organizações. `userId` e `email` devem vir do Supabase Auth, nunca do cliente.
 */
export async function provisionAccount(input: ProvisionAccountInput): Promise<void> {
  await getDb().$transaction(async (tx) => {
    await tx.$executeRaw`select pg_advisory_xact_lock(hashtextextended(${input.userId}, 0))`;

    await tx.user.upsert({
      where: { id: input.userId },
      create: { id: input.userId, email: input.email, name: input.name },
      update: { email: input.email },
    });

    const existing = await tx.organizationMember.findFirst({
      where: { userId: input.userId },
      select: { id: true },
    });
    if (existing) return;

    const organization = await tx.organization.create({ data: { name: input.organizationName } });
    await tx.organizationMember.create({
      data: { organizationId: organization.id, userId: input.userId, role: "OWNER" },
    });
  });
}
