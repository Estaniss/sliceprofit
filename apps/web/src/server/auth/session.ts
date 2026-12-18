import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/auth/routes";
import type { AccountContext } from "@/server/repositories/account";
import { getOrCreateAccount } from "@/server/services/account";
import { createSupabaseServerClient } from "@/server/supabase/server";

/**
 * Usuário autenticado, confirmado junto ao Supabase Auth (getUser valida o token no servidor;
 * cookies sozinhos não são confiáveis). Memoizado por requisição.
 */
export const getAuthenticatedUser = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
});

/**
 * Porta de entrada de toda página/ação privada: exige sessão válida e devolve usuário, organização
 * e papel resolvidos no servidor. Sessão ausente ou expirada redireciona ao login.
 */
export const requireAccount = cache(async (): Promise<AccountContext> => {
  const user = await getAuthenticatedUser();
  if (!user?.email) redirect(ROUTES.login);
  return getOrCreateAccount({
    userId: user.id,
    email: user.email,
    metadata: user.user_metadata,
  });
});
