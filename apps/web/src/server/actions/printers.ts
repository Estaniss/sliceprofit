"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { ROUTES } from "@/lib/auth/routes";
import { recordStatusSchema } from "@/lib/validation/names";
import { printerService } from "@/server/services/catalog";
import { runAction } from "./run";

// As actions recebem `unknown`: qualquer cliente pode chamá-las com qualquer corpo.

export async function createPrinterAction(input: unknown): Promise<ActionResult> {
  const result = await runAction((account) => printerService.create(account, input));
  if (!result.ok) return result;
  revalidatePath(ROUTES.printers);
  redirect(ROUTES.printers);
}

export async function updatePrinterAction(id: string, input: unknown): Promise<ActionResult> {
  const result = await runAction((account) => printerService.update(account, id, input));
  if (!result.ok) return result;
  revalidatePath(ROUTES.printers);
  redirect(ROUTES.printers);
}

export async function setPrinterStatusAction(id: string, status: unknown): Promise<ActionResult> {
  const parsed = recordStatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: "Status inválido." };
  const result = await runAction((account) => printerService.setStatus(account, id, parsed.data));
  if (result.ok) revalidatePath(ROUTES.printers);
  return result;
}
