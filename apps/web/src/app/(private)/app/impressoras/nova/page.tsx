import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PrinterForm } from "@/features/printers/components/printer-form";
import { ROUTES } from "@/lib/auth/routes";
import { requireAccount } from "@/server/auth/session";
import { canWrite } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Nova impressora" };

export default async function NewPrinterPage() {
  const account = await requireAccount();
  if (!canWrite(account.role)) redirect(ROUTES.printers);

  return (
    <main>
      <PageHeader title="Nova impressora" />
      <PrinterForm mode="create" />
    </main>
  );
}
