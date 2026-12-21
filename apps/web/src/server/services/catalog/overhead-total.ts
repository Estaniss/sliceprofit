import "server-only";
import { monthlyOverheadTotal } from "@sliceprofit/pricing-engine";
import { withTenant, type TenantTransaction } from "@/server/db/tenant";
import type { AccountContext } from "@/server/repositories/account";

/** Soma das despesas indiretas ATIVAS, dentro de uma transação já aberta (usa o motor). */
export async function sumActiveOverhead(
  tx: TenantTransaction,
  organizationId: string,
): Promise<string> {
  const rows = await tx.overheadExpense.findMany({
    where: { organizationId, status: "ACTIVE" },
    select: { monthlyAmount: true },
  });
  return monthlyOverheadTotal(rows.map((row) => row.monthlyAmount.toString())).toFixed(2);
}

/**
 * Soma mensal das despesas indiretas ATIVAS da organização, calculada pelo pricing-engine.
 * Devolve texto com 2 casas ("710.00"). É o "despesas fixas mensais" do rateio por hora produtiva.
 */
export async function getMonthlyOverheadTotal(account: AccountContext): Promise<string> {
  return withTenant(account.user.id, (tx) => sumActiveOverhead(tx, account.organization.id));
}
