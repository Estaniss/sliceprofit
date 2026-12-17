import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { getServerEnv } from "@/lib/env/server";
import { PrismaClient } from "@/generated/prisma/client";

const globalForDb = globalThis as unknown as { db?: PrismaClient };

/**
 * Cliente Prisma único por processo (reaproveitado no hot reload do desenvolvimento).
 * É criado sob demanda para que o build não dependa de credenciais do banco.
 * Deve ser usado apenas por repositórios (src/server/repositories).
 */
export function getDb(): PrismaClient {
  if (!globalForDb.db) {
    const adapter = new PrismaPg({ connectionString: getServerEnv().DATABASE_URL });
    globalForDb.db = new PrismaClient({ adapter });
  }
  return globalForDb.db;
}
