import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PricingProfileForm } from "@/features/pricing/components/pricing-profile-form";
import { ROUTES } from "@/lib/auth/routes";
import { requireAccount } from "@/server/auth/session";
import { canWrite } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Novo perfil de precificação" };

export default async function NewPage() {
  const account = await requireAccount();
  if (!canWrite(account.role)) redirect(ROUTES.profiles);

  return (
    <main>
      <PageHeader title="Novo perfil de precificação" />
      <PricingProfileForm mode="create" />
    </main>
  );
}
