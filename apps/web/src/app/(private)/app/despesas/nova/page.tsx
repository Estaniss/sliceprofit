import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { OverheadExpenseForm } from "@/features/settings/components/overhead-expense-form";
import { ROUTES } from "@/lib/auth/routes";
import { requireAccount } from "@/server/auth/session";
import { canWrite } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Nova despesa indireta" };

export default async function NewPage() {
  const account = await requireAccount();
  if (!canWrite(account.role)) redirect(ROUTES.overhead);

  return (
    <main>
      <PageHeader title="Nova despesa indireta" />
      <OverheadExpenseForm mode="create" />
    </main>
  );
}
