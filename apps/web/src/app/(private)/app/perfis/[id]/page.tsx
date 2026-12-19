import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PricingProfileForm } from "@/features/pricing/components/pricing-profile-form";
import { ROUTES } from "@/lib/auth/routes";
import { requireAccount } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { canWrite, pricingProfileService, type PricingProfileDto } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Editar" };

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const account = await requireAccount();
  if (!canWrite(account.role)) redirect(ROUTES.profiles);

  const { id } = await params;
  let record: PricingProfileDto;
  try {
    record = await pricingProfileService.get(account, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  return (
    <main>
      <PageHeader title={`Editar ${record.name}`} />
      <PricingProfileForm mode="edit" profile={record} />
    </main>
  );
}
