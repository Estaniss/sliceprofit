import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { MaterialForm } from "@/features/materials/components/material-form";
import { ROUTES } from "@/lib/auth/routes";
import { requireAccount } from "@/server/auth/session";
import { canWrite } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Novo material" };

export default async function NewMaterialPage() {
  const account = await requireAccount();
  if (!canWrite(account.role)) redirect(ROUTES.materials);

  return (
    <main>
      <PageHeader title="Novo material" />
      <MaterialForm mode="create" />
    </main>
  );
}
