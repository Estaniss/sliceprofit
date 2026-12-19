"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { ROUTES } from "@/lib/auth/routes";
import { recordStatusSchema } from "@/lib/validation/names";
import { materialService } from "@/server/services/catalog";
import { runAction } from "./run";

// As actions recebem `unknown`: qualquer cliente pode chamá-las com qualquer corpo.

export async function createMaterialAction(input: unknown): Promise<ActionResult> {
  const result = await runAction((account) => materialService.create(account, input));
  if (!result.ok) return result;
  revalidatePath(ROUTES.materials);
  redirect(ROUTES.materials);
}

export async function updateMaterialAction(id: string, input: unknown): Promise<ActionResult> {
  const result = await runAction((account) => materialService.update(account, id, input));
  if (!result.ok) return result;
  revalidatePath(ROUTES.materials);
  redirect(ROUTES.materials);
}

export async function setMaterialStatusAction(id: string, status: unknown): Promise<ActionResult> {
  const parsed = recordStatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: "Status inválido." };
  const result = await runAction((account) => materialService.setStatus(account, id, parsed.data));
  if (result.ok) revalidatePath(ROUTES.materials);
  return result;
}
