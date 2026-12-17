import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "./client";

export type TenantTransaction = Prisma.TransactionClient;

const userIdSchema = z.uuid();

/**
 * Executa `work` numa transação em que o Postgres aplica RLS como o usuário informado.
 *
 * Dentro da transação a role passa a ser `authenticated` e `auth.uid()` devolve `userId`; as
 * políticas das tabelas decidem o que é visível/alterável. O `userId` DEVE vir da sessão validada
 * no servidor, nunca de dados enviados pelo cliente. Toda consulta de dados de negócio deve usar
 * esta função; o acesso direto de getDb() é reservado ao provisionamento de contas.
 */
export async function withTenant<T>(
  userId: string,
  work: (tx: TenantTransaction) => Promise<T>,
): Promise<T> {
  const sub = userIdSchema.parse(userId);
  return getDb().$transaction(async (tx) => {
    const claims = JSON.stringify({ sub, role: "authenticated" });
    await tx.$executeRaw`select set_config('request.jwt.claims', ${claims}, true)`;
    await tx.$executeRawUnsafe("set local role authenticated");
    return work(tx);
  });
}
