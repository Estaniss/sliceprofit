import type { Metadata } from "next";
import Link from "next/link";
import { CatalogList, nameCell } from "@/components/catalog-list";
import { ROUTES } from "@/lib/auth/routes";
import { formatBRL, formatDecimalPtBR, isZeroDecimal } from "@/lib/format/number";
import { setPricingProfileStatusAction } from "@/server/actions/profiles";
import { requireAccount } from "@/server/auth/session";
import {
  canWrite,
  getMonthlyOverheadTotal,
  pricingProfileService,
} from "@/server/services/catalog";

export const metadata: Metadata = { title: "Perfis de precificação" };

const pct = (value: string) => `${formatDecimalPtBR(value, 0)}%`;

export default async function PricingProfilesPage({
  searchParams,
}: {
  searchParams: Promise<{ inativos?: string }>;
}) {
  const account = await requireAccount();
  const showInactive = (await searchParams).inativos === "1";
  const [profiles, overheadTotal] = await Promise.all([
    pricingProfileService.list(account, showInactive ? "ALL" : "ACTIVE"),
    getMonthlyOverheadTotal(account),
  ]);

  return (
    <CatalogList
      title="Perfis de precificação"
      description="Margem, taxas, mão de obra e energia de cada forma de venda (venda direta, marketplace...)."
      basePath={ROUTES.profiles}
      newLabel="Novo perfil"
      rows={profiles}
      showInactive={showInactive}
      writable={canWrite(account.role)}
      statusLabels={{ active: "Ativo", inactive: "Inativo" }}
      toggleLabels={{ show: "Mostrar inativos", hide: "Ocultar inativos" }}
      statusAction={setPricingProfileStatusAction}
      intro={
        <p className="mb-4 rounded-md border bg-card px-4 py-3 text-sm">
          Despesas fixas mensais usadas no rateio: <strong>{formatBRL(overheadTotal)}</strong>, a
          soma das{" "}
          <Link href={ROUTES.overhead} className="underline underline-offset-4">
            despesas indiretas
          </Link>{" "}
          ativas.
        </p>
      }
      empty={{
        titleActive: "Nenhum perfil ativo",
        titleAll: "Nenhum perfil cadastrado",
        ownerHint: "Crie um perfil para definir margem, impostos e taxas na hora de precificar.",
        memberHint: "Peça a um administrador da organização para cadastrar os perfis.",
        cta: "Cadastrar perfil",
      }}
      columns={[
        { header: "Nome", cell: (p) => nameCell(p.name) },
        { header: "Margem", align: "right", cell: (p) => pct(p.profitMarginPct) },
        { header: "Falha", align: "right", cell: (p) => pct(p.failureRatePct) },
        { header: "Mão de obra", align: "right", cell: (p) => `${formatBRL(p.laborHourlyRate)}/h` },
        { header: "Energia", align: "right", cell: (p) => `${formatBRL(p.energyTariffKwh)}/kWh` },
        {
          header: "Horas/mês",
          align: "right",
          cell: (p) => `${formatDecimalPtBR(p.productiveHoursPerMonth, 0)} h`,
        },
        {
          header: "Impostos e taxas",
          cell: (p) => {
            const parts = [
              !isZeroDecimal(p.taxPct) && `Impostos ${pct(p.taxPct)}`,
              !isZeroDecimal(p.marketplaceFeePct) && `Marketplace ${pct(p.marketplaceFeePct)}`,
              !isZeroDecimal(p.paymentFeePct) && `Pagamento ${pct(p.paymentFeePct)}`,
              !isZeroDecimal(p.fixedFeePerTransaction) &&
                `${formatBRL(p.fixedFeePerTransaction)}/transação`,
            ].filter(Boolean);
            return parts.length > 0 ? parts.join(" · ") : "—";
          },
        },
      ]}
    />
  );
}
