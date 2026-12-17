import { z } from "zod";

const postgresUrl = z
  .string()
  .regex(/^postgres(ql)?:\/\/.+/, "deve ser uma URL de conexão PostgreSQL (postgresql://...)");

/**
 * Variáveis exigidas pela aplicação em tempo de execução, apenas no servidor.
 * DIRECT_URL (migrações) é lida somente pelo Prisma CLI, em prisma.config.ts.
 * A chave service_role do Supabase não é usada e não deve ser configurada.
 */
export const serverEnvSchema = z.object({
  DATABASE_URL: postgresUrl,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class EnvValidationError extends Error {
  constructor(public readonly variables: readonly string[]) {
    // Lista apenas os NOMES das variáveis: valores podem ser segredos e nunca entram na mensagem.
    super(`Variáveis de ambiente ausentes ou inválidas: ${variables.join(", ")}`);
    this.name = "EnvValidationError";
  }
}

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
    throw new EnvValidationError(names);
  }
  return result.data;
}
