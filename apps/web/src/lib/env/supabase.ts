import { parseSupabaseEnv, type SupabaseEnv } from "./schema";

let cached: SupabaseEnv | undefined;

/** Valida na primeira chamada (não no import). Sem "server-only": o proxy também usa. */
export function getSupabaseEnv(): SupabaseEnv {
  cached ??= parseSupabaseEnv(process.env);
  return cached;
}
