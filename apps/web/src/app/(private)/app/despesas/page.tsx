import type { Metadata } from "next";
import { CatalogList, nameCell } from "@/components/catalog-list";
import { ROUTES } from "@/lib/auth/routes";
import { formatBRL } from "@/lib/format/number";
import { setOverheadExpenseStatusAction } from "@/server/actions/overhead";
import { requireAccount } from "@/server/auth/session";
import {
  canWrite,
  getMonthlyOverheadTotal,
  overheadExpenseService,
} from "@/server/services/catalog";

export const metadata: Metadata = { title: "Despesas indiretas" };

export default async function OverheadExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ inativos?: string }>;
}) {
  const account = await requireAccount();
  const showInactive = (await searchParams).inativos === "1";
  const [expenses, total] = await Promise.all([
    overheadExpenseService.list(account, showInactive ? "ALL" : "ACTIVE"),
    getMonthlyOverheadTotal(account),
  ]);

  return (
    <CatalogList
      title="Despesas indiretas"
      description="Custos fixos mensais (aluguel, internet, software...) rateados por hora produtiva."
      basePath={ROUTES.overhead}
      newLabel="Nova despesa"
      rows={expenses}
      showInactive={showInactive}
      writable={canWrite(account.role)}
      statusLabels={{ active: "Ativa", inactive: "Inativa" }}
      toggleLabels={{ show: "Mostrar inativas", hide: "Ocultar inativas" }}
      statusAction={setOverheadExpenseStatusAction}
      intro={
        <p className="mb-4 rounded-md border bg-card px-4 py-3 text-sm">
          Total mensal das despesas ativas: <strong>{formatBRL(total)}</strong>
        </p>
      }
      empty={{
        titleActive: "Nenhuma despesa ativa",
        titleAll: "Nenhuma despesa cadastrada",
        ownerHint: "Cadastre seus custos fixos mensais para que entrem no preço de cada peça.",
        memberHint: "Peça a um administrador da organização para cadastrar as despesas.",
        cta: "Cadastrar despesa",
      }}
      columns={[
        { header: "Despesa", cell: (e) => nameCell(e.name) },
        { header: "Valor mensal", align: "right", cell: (e) => formatBRL(e.monthlyAmount) },
      ]}
    />
  );
}
