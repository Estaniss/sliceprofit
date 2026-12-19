import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { CatalogList, nameCell } from "@/components/catalog-list";
import { ROUTES } from "@/lib/auth/routes";
import { formatBRL, formatDecimalPtBR } from "@/lib/format/number";
import { setPrinterStatusAction } from "@/server/actions/printers";
import { requireAccount } from "@/server/auth/session";
import { canWrite, printerService } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Impressoras" };

export default async function PrintersPage({
  searchParams,
}: {
  searchParams: Promise<{ inativos?: string }>;
}) {
  const account = await requireAccount();
  const showInactive = (await searchParams).inativos === "1";
  const printers = await printerService.list(account, showInactive ? "ALL" : "ACTIVE");

  return (
    <CatalogList
      title="Impressoras"
      description="Máquinas usadas no cálculo de depreciação, energia e manutenção."
      basePath={ROUTES.printers}
      newLabel="Nova impressora"
      rows={printers}
      showInactive={showInactive}
      writable={canWrite(account.role)}
      statusLabels={{ active: "Ativa", inactive: "Inativa" }}
      toggleLabels={{ show: "Mostrar inativas", hide: "Ocultar inativas" }}
      statusAction={setPrinterStatusAction}
      empty={{
        titleActive: "Nenhuma impressora ativa",
        titleAll: "Nenhuma impressora cadastrada",
        ownerHint:
          "Cadastre sua primeira impressora para calcular depreciação, energia e manutenção.",
        memberHint: "Peça a um administrador da organização para cadastrar as impressoras.",
        cta: "Cadastrar impressora",
      }}
      columns={[
        {
          header: "Nome",
          cell: (p) => nameCell(p.name, [p.manufacturer, p.model].filter(Boolean).join(" · ")),
        },
        {
          header: "Tecnologia",
          cell: (p) => (
            <Badge variant={p.technology === "FDM" ? "neutral" : "muted"}>{p.technology}</Badge>
          ),
        },
        { header: "Valor de compra", align: "right", cell: (p) => formatBRL(p.purchasePrice) },
        {
          header: "Vida útil",
          align: "right",
          cell: (p) => `${formatDecimalPtBR(String(p.lifespanHours))} h`,
        },
        {
          header: "Potência",
          align: "right",
          cell: (p) => `${formatDecimalPtBR(p.averagePowerWatts, 0)} W`,
        },
      ]}
    />
  );
}
