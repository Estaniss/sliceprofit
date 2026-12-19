import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatusToggle } from "@/components/status-toggle";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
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
  const writable = canWrite(account.role);

  return (
    <main>
      <PageHeader
        title="Impressoras"
        description="Máquinas usadas no cálculo de depreciação, energia e manutenção."
        actions={
          writable ? (
            <Link href={`${ROUTES.printers}/nova`} className={buttonVariants()}>
              <Plus className="size-4" aria-hidden="true" />
              Nova impressora
            </Link>
          ) : null
        }
      />

      <div className="mb-3 flex justify-end">
        <Link
          href={showInactive ? ROUTES.printers : `${ROUTES.printers}?inativos=1`}
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          {showInactive ? "Ocultar inativas" : "Mostrar inativas"}
        </Link>
      </div>

      {printers.length === 0 ? (
        <EmptyState
          title={showInactive ? "Nenhuma impressora cadastrada" : "Nenhuma impressora ativa"}
          description={
            writable
              ? "Cadastre sua primeira impressora para calcular depreciação, energia e manutenção."
              : "Peça a um administrador da organização para cadastrar as impressoras."
          }
          action={
            writable ? (
              <Link href={`${ROUTES.printers}/nova`} className={buttonVariants()}>
                Cadastrar impressora
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Nome
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Tecnologia
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Valor de compra
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Vida útil
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Potência
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
                {writable ? (
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Ações
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y">
              {printers.map((printer) => (
                <tr key={printer.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium">{printer.name}</div>
                    {printer.manufacturer || printer.model ? (
                      <div className="text-xs text-muted-foreground">
                        {[printer.manufacturer, printer.model].filter(Boolean).join(" · ")}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={printer.technology === "FDM" ? "neutral" : "muted"}>
                      {printer.technology}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatBRL(printer.purchasePrice)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatDecimalPtBR(String(printer.lifespanHours))} h
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatDecimalPtBR(printer.averagePowerWatts, 0)} W
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={printer.status === "ACTIVE" ? "success" : "muted"}>
                      {printer.status === "ACTIVE" ? "Ativa" : "Inativa"}
                    </Badge>
                  </td>
                  {writable ? (
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`${ROUTES.printers}/${printer.id}`}
                          aria-label={`Editar ${printer.name}`}
                          className={buttonVariants({ variant: "ghost", size: "sm" })}
                        >
                          Editar
                        </Link>
                        <StatusToggle
                          id={printer.id}
                          status={printer.status}
                          label={printer.name}
                          action={setPrinterStatusAction}
                        />
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
