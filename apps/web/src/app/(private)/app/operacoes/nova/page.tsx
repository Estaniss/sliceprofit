import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { LaborOperationForm } from "@/features/extras/components/labor-operation-form";
import { ROUTES } from "@/lib/auth/routes";
import { requireAccount } from "@/server/auth/session";
import { canWrite } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Nova operação" };

export default async function NewPage() {
  const account = await requireAccount();
  if (!canWrite(account.role)) redirect(ROUTES.operations);

  return (
    <main>
      <PageHeader title="Nova operação" />
      <LaborOperationForm mode="create" />
    </main>
  );
}
