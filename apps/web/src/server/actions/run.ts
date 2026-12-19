import "server-only";
import type { ActionResult } from "@/lib/action-result";
import { requireAccount } from "@/server/auth/session";
import type { AccountContext } from "@/server/repositories/account";
import { ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";

/**
 * Executa uma operação de cadastro para o usuário logado e traduz os erros de domínio em
 * resultado para a interface. Sessão ausente redireciona ao login (requireAccount); erros
 * inesperados sobem e o Next exibe a página de erro, sem vazar detalhes.
 */
export async function runAction(
  work: (account: AccountContext) => Promise<unknown>,
): Promise<ActionResult> {
  const account = await requireAccount();
  try {
    await work(account);
    return { ok: true };
  } catch (error) {
    if (error instanceof ValidationError) return { ok: false, fieldErrors: error.fieldErrors };
    if (error instanceof ForbiddenError) return { ok: false, error: error.message };
    if (error instanceof NotFoundError) return { ok: false, error: "Registro não encontrado." };
    throw error;
  }
}
