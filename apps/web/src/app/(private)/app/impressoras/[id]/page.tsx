import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PrinterForm } from "@/features/printers/components/printer-form";
import { ROUTES } from "@/lib/auth/routes";
import { requireAccount } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { canWrite, printerService, type PrinterDto } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Editar impressora" };

export default async function EditPrinterPage({ params }: { params: Promise<{ id: string }> }) {
  const account = await requireAccount();
  if (!canWrite(account.role)) redirect(ROUTES.printers);

  const { id } = await params;
  let printer: PrinterDto;
  try {
    printer = await printerService.get(account, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  return (
    <main>
      <PageHeader title={`Editar ${printer.name}`} />
      <PrinterForm mode="edit" printer={printer} />
    </main>
  );
}
