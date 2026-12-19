import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { ExtraItemForm } from "@/features/extras/components/extra-item-form";
import { ROUTES } from "@/lib/auth/routes";
import { requireAccount } from "@/server/auth/session";
import { canWrite } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Novo item extra" };

export default async function NewPage() {
  const account = await requireAccount();
  if (!canWrite(account.role)) redirect(ROUTES.extras);

  return (
    <main>
      <PageHeader title="Novo item extra" />
      <ExtraItemForm mode="create" />
    </main>
  );
}
