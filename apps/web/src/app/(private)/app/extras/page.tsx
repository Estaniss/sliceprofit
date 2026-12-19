import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { CatalogList, nameCell } from "@/components/catalog-list";
import { EXTRA_ITEM_CATEGORY_LABELS } from "@/features/extras/labels";
import { ROUTES } from "@/lib/auth/routes";
import { formatBRL } from "@/lib/format/number";
import { setExtraItemStatusAction } from "@/server/actions/extras";
import { requireAccount } from "@/server/auth/session";
import { canWrite, extraItemService } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Extras" };

export default async function ExtraItemsPage({
  searchParams,
}: {
  searchParams: Promise<{ inativos?: string }>;
}) {
  const account = await requireAccount();
  const showInactive = (await searchParams).inativos === "1";
  const items = await extraItemService.list(account, showInactive ? "ALL" : "ACTIVE");

  return (
    <CatalogList
      title="Extras"
      description="Parafusos, ímãs, insertos, cola, tinta, lixas, embalagens e outros insumos."
      basePath={ROUTES.extras}
      newLabel="Novo item"
      rows={items}
      showInactive={showInactive}
      writable={canWrite(account.role)}
      statusLabels={{ active: "Ativo", inactive: "Inativo" }}
      toggleLabels={{ show: "Mostrar inativos", hide: "Ocultar inativos" }}
      statusAction={setExtraItemStatusAction}
      empty={{
        titleActive: "Nenhum item extra ativo",
        titleAll: "Nenhum item extra cadastrado",
        ownerHint: "Cadastre os insumos além do filamento que entram no custo das peças.",
        memberHint: "Peça a um administrador da organização para cadastrar os itens extras.",
        cta: "Cadastrar item",
      }}
      columns={[
        { header: "Nome", cell: (i) => nameCell(i.name) },
        {
          header: "Categoria",
          cell: (i) => <Badge>{EXTRA_ITEM_CATEGORY_LABELS[i.category]}</Badge>,
        },
        {
          header: "Preço por unidade",
          align: "right",
          cell: (i) => `${formatBRL(i.unitPrice)} / ${i.unitLabel}`,
        },
      ]}
    />
  );
}
