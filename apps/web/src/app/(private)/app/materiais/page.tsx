import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { CatalogList, nameCell } from "@/components/catalog-list";
import { MATERIAL_TYPE_LABELS, WEIGHT_UNIT_LABELS } from "@/features/materials/labels";
import { ROUTES } from "@/lib/auth/routes";
import { formatBRL, formatDecimalPtBR } from "@/lib/format/number";
import { setMaterialStatusAction } from "@/server/actions/materials";
import { requireAccount } from "@/server/auth/session";
import { canWrite, materialService } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Materiais" };

export default async function MaterialsPage({
  searchParams,
}: {
  searchParams: Promise<{ inativos?: string }>;
}) {
  const account = await requireAccount();
  const showInactive = (await searchParams).inativos === "1";
  const materials = await materialService.list(account, showInactive ? "ALL" : "ACTIVE");

  return (
    <CatalogList
      title="Materiais"
      description="Filamentos e demais materiais. O custo por grama é calculado automaticamente."
      basePath={ROUTES.materials}
      newLabel="Novo material"
      rows={materials}
      showInactive={showInactive}
      writable={canWrite(account.role)}
      statusLabels={{ active: "Ativo", inactive: "Inativo" }}
      toggleLabels={{ show: "Mostrar inativos", hide: "Ocultar inativos" }}
      statusAction={setMaterialStatusAction}
      empty={{
        titleActive: "Nenhum material ativo",
        titleAll: "Nenhum material cadastrado",
        ownerHint: "Cadastre seus filamentos para calcular o custo de material de cada peça.",
        memberHint: "Peça a um administrador da organização para cadastrar os materiais.",
        cta: "Cadastrar material",
      }}
      columns={[
        {
          header: "Nome",
          cell: (m) => nameCell(m.name, [m.color, m.manufacturer].filter(Boolean).join(" · ")),
        },
        { header: "Tipo", cell: (m) => <Badge>{MATERIAL_TYPE_LABELS[m.type]}</Badge> },
        { header: "Preço", align: "right", cell: (m) => formatBRL(m.purchasePrice) },
        {
          header: "Peso",
          align: "right",
          cell: (m) => `${formatDecimalPtBR(m.netWeight, 0)} ${WEIGHT_UNIT_LABELS[m.weightUnit]}`,
        },
        {
          header: "Custo por grama",
          align: "right",
          cell: (m) => `${formatBRL(m.costPerGram)}/g`,
        },
        {
          header: "Desperdício",
          align: "right",
          cell: (m) => `${formatDecimalPtBR(m.wasteRatePct, 0)}%`,
        },
      ]}
    />
  );
}
