import "server-only";
import {
  type PricingInput,
  PricingInputError,
  UnsupportedTechnologyError,
  applyDiscount,
  calculatePrice,
  simulateBatches,
} from "@sliceprofit/pricing-engine";
import { calculationRequestSchema, type CalculationRequest } from "@/features/calculator/schemas";
import type { CalculationData } from "@/features/calculator/types";
import { withTenant } from "@/server/db/tenant";
import { ValidationError } from "@/server/errors";
import type { AccountContext } from "@/server/repositories/account";
import { sumActiveOverhead } from "@/server/services/catalog/overhead-total";
import { buildEngineInput, type CalculationRecords } from "./build-input";

/** Chave de erro para problemas que não pertencem a um campo (a interface mostra no topo). */
export const FORM_ERROR_KEY = "_form";

function fieldErrorsFrom(issues: readonly { path: readonly PropertyKey[]; message: string }[]) {
  const errors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join(".") : FORM_ERROR_KEY;
    (errors[key] ??= []).push(issue.message);
  }
  return errors;
}

function parseRequest(raw: unknown): CalculationRequest {
  const parsed = calculationRequestSchema.safeParse(raw);
  if (!parsed.success) throw new ValidationError(fieldErrorsFrom(parsed.error.issues));
  return parsed.data;
}

/** Carrega, dentro do RLS e da organização, apenas registros ATIVOS referenciados pelo pedido. */
async function loadRecords(
  account: AccountContext,
  request: CalculationRequest,
): Promise<CalculationRecords> {
  const organizationId = account.organization.id;
  const unique = (ids: string[]) => [...new Set(ids)];

  return withTenant(account.user.id, async (tx) => {
    const [printer, materials, operations, extras, profile, monthlyFixedExpenses] =
      await Promise.all([
        tx.printer.findFirst({
          where: { id: request.printerId, organizationId, status: "ACTIVE" },
        }),
        tx.material.findMany({
          where: {
            id: { in: unique(request.materials.map((m) => m.materialId)) },
            organizationId,
            status: "ACTIVE",
          },
        }),
        tx.laborOperation.findMany({
          where: {
            id: { in: unique(request.operations.map((o) => o.operationId)) },
            organizationId,
            status: "ACTIVE",
          },
        }),
        tx.extraItem.findMany({
          where: {
            id: { in: unique(request.extras.map((e) => e.extraItemId)) },
            organizationId,
            status: "ACTIVE",
          },
        }),
        tx.pricingProfile.findFirst({
          where: { id: request.profileId, organizationId, status: "ACTIVE" },
        }),
        sumActiveOverhead(tx, organizationId),
      ]);

    const errors: Record<string, string[]> = {};
    if (!printer) errors.printerId = ["Impressora não encontrada ou inativa."];
    if (!profile) errors.profileId = ["Perfil de precificação não encontrado ou inativo."];
    if (printer && profile && Object.keys(errors).length === 0) {
      return {
        printer,
        profile,
        materials: new Map(materials.map((row) => [row.id, row])),
        operations: new Map(operations.map((row) => [row.id, row])),
        extras: new Map(extras.map((row) => [row.id, row])),
        monthlyFixedExpenses,
      };
    }
    throw new ValidationError(errors);
  });
}

/** Caminhos do motor → campos do formulário (as listas do motor seguem a ordem do pedido). */
function formPath(enginePath: string): string {
  if (enginePath === "printTimeHours") return "printTime.hours";
  if (enginePath === "quantity") return "quantity";
  const labor = /^labor\.(\d+)\.(minutes|amount)$/.exec(enginePath);
  if (labor) return `operations.${labor[1]}.minutes`;
  const material = /^materials\.(\d+)\.grams$/.exec(enginePath);
  if (material) return `materials.${material[1]}.grams`;
  const extra = /^extras\.(\d+)\.quantity$/.exec(enginePath);
  if (extra) return `extras.${extra[1]}.quantity`;
  return FORM_ERROR_KEY;
}

function translateEngineError(error: unknown, discount = false): unknown {
  if (error instanceof UnsupportedTechnologyError) {
    return new ValidationError({ printerId: [error.message] });
  }
  if (error instanceof PricingInputError) {
    if (discount) return new ValidationError({ "discount.value": [error.message] });
    const errors: Record<string, string[]> = {};
    for (const issue of error.issues.length > 0
      ? error.issues
      : [{ path: "", message: error.message }]) {
      (errors[formPath(issue.path)] ??= []).push(issue.message);
    }
    return new ValidationError(errors);
  }
  return error;
}

/**
 * Calcula custo e preço de uma peça com os cadastros da organização. Qualquer papel pode
 * calcular (é só leitura). Nada é gravado: salvar como orçamento é uma etapa posterior.
 */
export async function calculateDetailed(
  account: AccountContext,
  rawRequest: unknown,
): Promise<{ data: CalculationData; request: CalculationRequest; engineInput: PricingInput }> {
  const request = parseRequest(rawRequest);
  const records = await loadRecords(account, request);
  const engineInput = buildEngineInput(request, records);

  let result;
  let batches;
  try {
    result = calculatePrice(engineInput);
    batches =
      request.batchQuantities.length > 0
        ? simulateBatches(engineInput, request.batchQuantities)
        : [];
  } catch (error) {
    throw translateEngineError(error);
  }

  let discount = null;
  if (request.discount) {
    try {
      discount = applyDiscount(result, request.discount);
    } catch (error) {
      throw translateEngineError(error, true);
    }
  }

  return {
    data: {
      context: {
        partName: request.partName,
        printerName: records.printer.name,
        profileName: records.profile.name,
        monthlyFixedExpenses: records.monthlyFixedExpenses,
      },
      result,
      batches,
      discount,
    },
    request,
    engineInput,
  };
}

/** Versão pública: só o que a interface precisa. */
export async function runCalculation(
  account: AccountContext,
  rawRequest: unknown,
): Promise<CalculationData> {
  return (await calculateDetailed(account, rawRequest)).data;
}
