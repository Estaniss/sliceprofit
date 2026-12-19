import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { MaterialForm } from "@/features/materials/components/material-form";
import { ROUTES } from "@/lib/auth/routes";
import { requireAccount } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { canWrite, materialService, type MaterialDto } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Editar material" };

export default async function EditMaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const account = await requireAccount();
  if (!canWrite(account.role)) redirect(ROUTES.materials);

  const { id } = await params;
  let material: MaterialDto;
  try {
    material = await materialService.get(account, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  return (
    <main>
      <PageHeader title={`Editar ${material.name}`} />
      <MaterialForm mode="edit" material={material} />
    </main>
  );
}
