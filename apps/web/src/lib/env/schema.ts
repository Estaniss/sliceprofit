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

/**
 * Supabase Auth. Lidas apenas no servidor (proxy, Server Actions, Route Handlers); o navegador
 * não fala com o Supabase. Nunca configure a chave service_role.
 */
export const supabaseEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url("deve ser uma URL (https://<projeto>.supabase.co)"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, "chave pública (anon/publishable) ausente"),
  // Origem pública do app, usada nos links de e-mail (confirmação e recuperação de senha).
  NEXT_PUBLIC_APP_URL: z.url("deve ser a URL pública do app (http://localhost:3000)"),
});

export type SupabaseEnv = z.infer<typeof supabaseEnvSchema>;

export class EnvValidationError extends Error {
  constructor(public readonly variables: readonly string[]) {
    // Lista apenas os NOMES das variáveis: valores podem ser segredos e nunca entram na mensagem.
    super(`Variáveis de ambiente ausentes ou inválidas: ${variables.join(", ")}`);
    this.name = "EnvValidationError";
  }
}

function parseEnv<T extends z.ZodType>(schema: T, source: Record<string, string | undefined>) {
  const result = schema.safeParse(source);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
    throw new EnvValidationError(names);
  }
  return result.data as z.infer<T>;
}

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  return parseEnv(serverEnvSchema, source);
}

export function parseSupabaseEnv(source: Record<string, string | undefined>): SupabaseEnv {
  return parseEnv(supabaseEnvSchema, source);
}
