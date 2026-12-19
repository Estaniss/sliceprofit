import "server-only";
import { monthlyOverheadTotal } from "@sliceprofit/pricing-engine";
import { withTenant } from "@/server/db/tenant";
import type { AccountContext } from "@/server/repositories/account";

/**
 * Soma mensal das despesas indiretas ATIVAS da organização, calculada pelo pricing-engine.
 * Devolve texto com 2 casas ("710.00"). É o "despesas fixas mensais" do rateio por hora produtiva.
 */
export async function getMonthlyOverheadTotal(account: AccountContext): Promise<string> {
  return withTenant(account.user.id, async (tx) => {
    const rows = await tx.overheadExpense.findMany({
      where: { organizationId: account.organization.id, status: "ACTIVE" },
      select: { monthlyAmount: true },
    });
    return monthlyOverheadTotal(rows.map((row) => row.monthlyAmount.toString())).toFixed(2);
  });
}
