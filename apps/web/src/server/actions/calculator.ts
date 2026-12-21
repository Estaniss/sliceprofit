"use server";

import type { CalculationActionResult } from "@/features/calculator/types";
import { requireAccount } from "@/server/auth/session";
import { ValidationError } from "@/server/errors";
import { FORM_ERROR_KEY, runCalculation } from "@/server/services/calculator";

/**
 * Recebe `unknown`: qualquer cliente pode chamar a action com qualquer corpo. Só IDs e
 * quantidades são aproveitados; os preços vêm do banco (ver runCalculation).
 */
export async function calculateAction(input: unknown): Promise<CalculationActionResult> {
  const account = await requireAccount();
  try {
    return { ok: true, data: await runCalculation(account, input) };
  } catch (error) {
    if (error instanceof ValidationError) {
      const { [FORM_ERROR_KEY]: general, ...fieldErrors } = error.fieldErrors;
      return { ok: false, error: general?.[0], fieldErrors };
    }
    throw error;
  }
}
