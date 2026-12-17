import "server-only";
import { organizationNameSchema, personNameSchema } from "@/lib/validation/names";
import {
  findAccountContext,
  provisionAccount,
  type AccountContext,
} from "@/server/repositories/account";

export type AuthIdentity = {
  userId: string;
  email: string;
  /** user_metadata do Supabase: editável pelo usuário, tratado apenas como sugestão de nomes. */
  metadata?: Record<string, unknown>;
};

const DEFAULT_ORGANIZATION_NAME = "Minha organização";

function suggestedName(identity: AuthIdentity): string {
  const parsed = personNameSchema.safeParse(identity.metadata?.name);
  if (parsed.success) return parsed.data;
  return identity.email.split("@")[0] || "Usuário";
}

function suggestedOrganizationName(identity: AuthIdentity): string {
  const parsed = organizationNameSchema.safeParse(identity.metadata?.organization_name);
  return parsed.success ? parsed.data : DEFAULT_ORGANIZATION_NAME;
}

/**
 * Devolve o contexto (usuário, organização, papel) de um usuário autenticado, criando a conta
 * na primeira vez. A organização é sempre resolvida pelo servidor a partir da identidade validada.
 */
export async function getOrCreateAccount(identity: AuthIdentity): Promise<AccountContext> {
  const existing = await findAccountContext(identity.userId);
  if (existing) return existing;

  await provisionAccount({
    userId: identity.userId,
    email: identity.email.toLowerCase(),
    name: suggestedName(identity),
    organizationName: suggestedOrganizationName(identity),
  });

  const created = await findAccountContext(identity.userId);
  if (!created) throw new Error("Não foi possível carregar a conta após o provisionamento.");
  return created;
}
