import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { CatalogList, nameCell } from "@/components/catalog-list";
import { BILLING_TYPE_LABELS, LABOR_OPERATION_KIND_LABELS } from "@/features/extras/labels";
import { ROUTES } from "@/lib/auth/routes";
import { formatBRL, formatDecimalPtBR } from "@/lib/format/number";
import { setLaborOperationStatusAction } from "@/server/actions/operations";
import { requireAccount } from "@/server/auth/session";
import { canWrite, laborOperationService } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Operações" };

export default async function LaborOperationsPage({
  searchParams,
}: {
  searchParams: Promise<{ inativos?: string }>;
}) {
  const account = await requireAccount();
  const showInactive = (await searchParams).inativos === "1";
  const operations = await laborOperationService.list(account, showInactive ? "ALL" : "ACTIVE");

  return (
    <CatalogList
      title="Operações"
      description="Trabalho manual: preparação, acabamento, montagem, embalagem. Cobradas por tempo ou valor fixo."
      basePath={ROUTES.operations}
      newLabel="Nova operação"
      rows={operations}
      showInactive={showInactive}
      writable={canWrite(account.role)}
      statusLabels={{ active: "Ativa", inactive: "Inativa" }}
      toggleLabels={{ show: "Mostrar inativas", hide: "Ocultar inativas" }}
      statusAction={setLaborOperationStatusAction}
      empty={{
        titleActive: "Nenhuma operação ativa",
        titleAll: "Nenhuma operação cadastrada",
        ownerHint: "Cadastre as etapas manuais (lixar, pintar, montar...) que entram no custo.",
        memberHint: "Peça a um administrador da organização para cadastrar as operações.",
        cta: "Cadastrar operação",
      }}
      columns={[
        { header: "Nome", cell: (o) => nameCell(o.name, LABOR_OPERATION_KIND_LABELS[o.kind]) },
        {
          header: "Cobrança",
          cell: (o) => <Badge variant="muted">{BILLING_TYPE_LABELS[o.billingType]}</Badge>,
        },
        {
          header: "Valor",
          align: "right",
          cell: (o) =>
            o.billingType === "TIME"
              ? `${formatDecimalPtBR(o.defaultMinutes, 0)} min`
              : formatBRL(o.fixedPrice),
        },
      ]}
    />
  );
}
