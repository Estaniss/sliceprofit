import { toNestErrors } from "@hookform/resolvers";
import type { Resolver } from "react-hook-form";
import { parseDecimalInput } from "@/lib/format/number";
import { calculationRequestSchema } from "./schemas";

/** Tudo é texto/booleano: o que o usuário digita ou marca. A conversão acontece em buildCalculationRequest. */
export type CalculatorFormValues = {
  partName: string;
  quantity: string;
  printerId: string;
  printHours: string;
  printMinutes: string;
  materials: { materialId: string; grams: string; wasteIncluded: boolean }[];
  operations: { operationId: string; scope: string; minutes: string }[];
  extras: { extraItemId: string; scope: string; quantity: string }[];
  profileId: string;
  /** Quantidades para simular, separadas por vírgula (ex.: "1, 5, 10"). */
  batchQuantities: string;
};

const INTEGER = /^\d+$/;
const BATCH_ERROR = "Use números inteiros separados por vírgula (ex.: 1, 5, 10).";

/** "" → undefined (o schema reclama); texto não numérico → NaN (o schema reclama). */
function integerOrUndefined(text: string): number | undefined {
  const value = text.trim();
  if (value === "") return undefined;
  return INTEGER.test(value) ? Number(value) : Number.NaN;
}

function integerOrZero(text: string): number {
  const value = text.trim();
  if (value === "") return 0;
  return INTEGER.test(value) ? Number(value) : Number.NaN;
}

/**
 * Converte o que foi digitado (pt-BR) no pedido que o servidor espera, e devolve os erros de
 * conversão por campo (ex.: valor ambíguo "1.800"). Os nomes dos campos são os do formulário.
 */
export function buildCalculationRequest(values: CalculatorFormValues) {
  const errors: Record<string, string> = {};

  const decimal = (raw: string, field: string) => {
    const parsed = parseDecimalInput(raw);
    if (parsed.ok) return parsed.value;
    errors[field] = parsed.message;
    return raw;
  };

  let batchQuantities: number[] = [];
  const batchText = values.batchQuantities.trim();
  if (batchText !== "") {
    const tokens = batchText.split(/[\s,;]+/).filter(Boolean);
    if (tokens.every((token) => INTEGER.test(token))) {
      batchQuantities = tokens.map(Number);
    } else {
      errors.batchQuantities = BATCH_ERROR;
    }
  }

  const payload = {
    partName: values.partName,
    quantity: integerOrUndefined(values.quantity),
    printerId: values.printerId,
    printTime: {
      hours: integerOrZero(values.printHours),
      minutes: integerOrZero(values.printMinutes),
    },
    materials: values.materials.map((line, index) => ({
      materialId: line.materialId,
      grams: decimal(line.grams, `materials.${index}.grams`),
      wasteIncludedInConsumption: line.wasteIncluded,
    })),
    operations: values.operations.map((line, index) => ({
      operationId: line.operationId,
      scope: line.scope,
      minutes: decimal(line.minutes, `operations.${index}.minutes`),
    })),
    extras: values.extras.map((line, index) => ({
      extraItemId: line.extraItemId,
      scope: line.scope,
      quantity: decimal(line.quantity, `extras.${index}.quantity`),
    })),
    profileId: values.profileId,
    batchQuantities,
  };

  return { payload, errors };
}

/** Caminhos do schema do servidor → nomes dos campos do formulário. */
export function toFormPath(schemaPath: string): string {
  if (schemaPath === "printTime" || schemaPath === "printTime.hours") return "printHours";
  if (schemaPath === "printTime.minutes") return "printMinutes";
  if (schemaPath === "batchQuantities" || schemaPath.startsWith("batchQuantities."))
    return "batchQuantities";
  if (schemaPath === "materials" || schemaPath === "operations" || schemaPath === "extras") {
    return `${schemaPath}.root`;
  }
  return schemaPath.replace(
    /^materials\.(\d+)\.wasteIncludedInConsumption$/,
    "materials.$1.wasteIncluded",
  );
}

/** Erros do servidor (por caminho do schema) → erros por campo do formulário. */
export function serverErrorsToFormPaths(
  fieldErrors: Record<string, string[] | undefined> | undefined,
): { path: string; message: string }[] {
  const result: { path: string; message: string }[] = [];
  for (const [schemaPath, messages] of Object.entries(fieldErrors ?? {})) {
    const message = messages?.[0];
    if (message) result.push({ path: toFormPath(schemaPath), message });
  }
  return result;
}

/**
 * Resolver do React Hook Form: converte os textos pt-BR e valida com o MESMO schema do servidor.
 * Erros de conversão têm prioridade no campo.
 */
export const calculatorResolver: Resolver<CalculatorFormValues> = async (
  values,
  _context,
  options,
) => {
  const { payload, errors: conversionErrors } = buildCalculationRequest(values);
  const flat: Record<string, { type: string; message: string }> = {};

  const parsed = calculationRequestSchema.safeParse(payload);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const path = toFormPath(issue.path.join("."));
      flat[path] ??= { type: "validation", message: issue.message };
    }
  }
  for (const [path, message] of Object.entries(conversionErrors))
    flat[path] = { type: "validate", message };

  if (Object.keys(flat).length === 0) return { values, errors: {} };
  return { values: {}, errors: toNestErrors(flat, options) };
};
