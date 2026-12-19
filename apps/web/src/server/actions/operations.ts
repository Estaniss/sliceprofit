"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { ROUTES } from "@/lib/auth/routes";
import { recordStatusSchema } from "@/lib/validation/names";
import { laborOperationService } from "@/server/services/catalog";
import { runAction } from "./run";

// As actions recebem `unknown`: qualquer cliente pode chamá-las com qualquer corpo.

export async function createLaborOperationAction(input: unknown): Promise<ActionResult> {
  const result = await runAction((account) => laborOperationService.create(account, input));
  if (!result.ok) return result;
  revalidatePath(ROUTES.operations);
  redirect(ROUTES.operations);
}

export async function updateLaborOperationAction(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  const result = await runAction((account) => laborOperationService.update(account, id, input));
  if (!result.ok) return result;
  revalidatePath(ROUTES.operations);
  redirect(ROUTES.operations);
}

export async function setLaborOperationStatusAction(
  id: string,
  status: unknown,
): Promise<ActionResult> {
  const parsed = recordStatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: "Status inválido." };
  const result = await runAction((account) =>
    laborOperationService.setStatus(account, id, parsed.data),
  );
  if (result.ok) revalidatePath(ROUTES.operations);
  return result;
}
