import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { ExtraItemForm } from "@/features/extras/components/extra-item-form";
import { ROUTES } from "@/lib/auth/routes";
import { requireAccount } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { canWrite, extraItemService, type ExtraItemDto } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Editar" };

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const account = await requireAccount();
  if (!canWrite(account.role)) redirect(ROUTES.extras);

  const { id } = await params;
  let record: ExtraItemDto;
  try {
    record = await extraItemService.get(account, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  return (
    <main>
      <PageHeader title={`Editar ${record.name}`} />
      <ExtraItemForm mode="edit" item={record} />
    </main>
  );
}
