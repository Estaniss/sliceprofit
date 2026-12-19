import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { LaborOperationForm } from "@/features/extras/components/labor-operation-form";
import { ROUTES } from "@/lib/auth/routes";
import { requireAccount } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { canWrite, laborOperationService, type LaborOperationDto } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Editar" };

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const account = await requireAccount();
  if (!canWrite(account.role)) redirect(ROUTES.operations);

  const { id } = await params;
  let record: LaborOperationDto;
  try {
    record = await laborOperationService.get(account, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  return (
    <main>
      <PageHeader title={`Editar ${record.name}`} />
      <LaborOperationForm mode="edit" operation={record} />
    </main>
  );
}
