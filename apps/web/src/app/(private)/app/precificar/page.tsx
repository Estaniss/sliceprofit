import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { CalculatorForm } from "@/features/calculator/components/calculator-form";
import type { CalculatorOptions } from "@/features/calculator/types";
import { ROUTES } from "@/lib/auth/routes";
import { requireAccount } from "@/server/auth/session";
import {
  canWrite,
  extraItemService,
  getMonthlyOverheadTotal,
  laborOperationService,
  materialService,
  pricingProfileService,
  printerService,
} from "@/server/services/catalog";

export const metadata: Metadata = { title: "Precificar" };

export default async function CalculatorPage() {
  const account = await requireAccount();
  const [printers, materials, operations, extras, profiles, monthlyFixedExpenses] =
    await Promise.all([
      printerService.list(account),
      materialService.list(account),
      laborOperationService.list(account),
      extraItemService.list(account),
      pricingProfileService.list(account),
      getMonthlyOverheadTotal(account),
    ]);

  const missing: { label: string; href: string }[] = [];
  if (!printers.some((printer) => printer.technology === "FDM")) {
    missing.push({ label: "uma impressora FDM", href: `${ROUTES.printers}/nova` });
  }
  if (materials.length === 0)
    missing.push({ label: "um material", href: `${ROUTES.materials}/nova` });
  if (profiles.length === 0)
    missing.push({ label: "um perfil de precificação", href: `${ROUTES.profiles}/nova` });

  const options: CalculatorOptions = {
    printers: printers.map(({ id, name, technology }) => ({ id, name, technology })),
    materials: materials.map(({ id, name, type, costPerGram }) => ({
      id,
      name,
      type,
      costPerGram,
    })),
    operations: operations.map(({ id, name, kind, billingType, defaultMinutes, fixedPrice }) => ({
      id,
      name,
      kind,
      billingType,
      defaultMinutes,
      fixedPrice,
    })),
    extras: extras.map(({ id, name, unitLabel, unitPrice }) => ({
      id,
      name,
      unitLabel,
      unitPrice,
    })),
    profiles: profiles.map((profile) => ({
      id: profile.id,
      name: profile.name,
      profitMarginPct: profile.profitMarginPct,
      failureRatePct: profile.failureRatePct,
      laborHourlyRate: profile.laborHourlyRate,
      energyTariffKwh: profile.energyTariffKwh,
      productiveHoursPerMonth: profile.productiveHoursPerMonth,
      taxPct: profile.taxPct,
      marketplaceFeePct: profile.marketplaceFeePct,
      paymentFeePct: profile.paymentFeePct,
      fixedFeePerTransaction: profile.fixedFeePerTransaction,
    })),
    monthlyFixedExpenses,
  };

  return (
    <main>
      <PageHeader
        title="Precificar"
        description="Descubra o custo real de fabricação, o preço mínimo e o preço sugerido de uma peça."
      />
      {missing.length > 0 ? (
        <EmptyState
          title="Faltam cadastros para precificar"
          description={
            canWrite(account.role)
              ? `Cadastre ${missing.map((item) => item.label).join(", ")} para começar.`
              : `Peça a um administrador da organização para cadastrar ${missing.map((item) => item.label).join(", ")}.`
          }
          action={
            canWrite(account.role) ? (
              <div className="flex flex-wrap justify-center gap-2">
                {missing.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    Cadastrar {item.label}
                  </Link>
                ))}
              </div>
            ) : undefined
          }
        />
      ) : (
        <CalculatorForm options={options} />
      )}
    </main>
  );
}
