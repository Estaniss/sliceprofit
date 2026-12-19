"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { ROUTES } from "@/lib/auth/routes";
import { recordStatusSchema } from "@/lib/validation/names";
import { pricingProfileService } from "@/server/services/catalog";
import { runAction } from "./run";

// As actions recebem `unknown`: qualquer cliente pode chamá-las com qualquer corpo.

export async function createPricingProfileAction(input: unknown): Promise<ActionResult> {
  const result = await runAction((account) => pricingProfileService.create(account, input));
  if (!result.ok) return result;
  revalidatePath(ROUTES.profiles);
  redirect(ROUTES.profiles);
}

export async function updatePricingProfileAction(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  const result = await runAction((account) => pricingProfileService.update(account, id, input));
  if (!result.ok) return result;
  revalidatePath(ROUTES.profiles);
  redirect(ROUTES.profiles);
}

export async function setPricingProfileStatusAction(
  id: string,
  status: unknown,
): Promise<ActionResult> {
  const parsed = recordStatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: "Status inválido." };
  const result = await runAction((account) =>
    pricingProfileService.setStatus(account, id, parsed.data),
  );
  if (result.ok) revalidatePath(ROUTES.profiles);
  return result;
}
