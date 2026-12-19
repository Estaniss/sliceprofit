import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { OverheadExpenseForm } from "@/features/settings/components/overhead-expense-form";
import { ROUTES } from "@/lib/auth/routes";
import { requireAccount } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import {
  canWrite,
  overheadExpenseService,
  type OverheadExpenseDto,
} from "@/server/services/catalog";

export const metadata: Metadata = { title: "Editar" };

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const account = await requireAccount();
  if (!canWrite(account.role)) redirect(ROUTES.overhead);

  const { id } = await params;
  let record: OverheadExpenseDto;
  try {
    record = await overheadExpenseService.get(account, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  return (
    <main>
      <PageHeader title={`Editar ${record.name}`} />
      <OverheadExpenseForm mode="edit" expense={record} />
    </main>
  );
}
