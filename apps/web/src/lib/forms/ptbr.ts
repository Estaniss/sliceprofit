import { zodResolver } from "@hookform/resolvers/zod";
import type { FieldValues, Resolver, ResolverOptions, ResolverResult } from "react-hook-form";
import type { z } from "zod";
import { parseDecimalInput } from "@/lib/format/number";

/** Como cada campo de texto do formulário vira o valor que o servidor espera. */
export type PtBrFormSpec = {
  /** Decimal obrigatório: vazio segue vazio e o schema reclama. */
  decimals?: readonly string[];
  /** Decimal com padrão no schema: vazio é omitido para valer o padrão. */
  defaultedDecimals?: readonly string[];
  /** Decimal opcional: vazio segue vazio (o schema transforma em null). */
  optionalDecimals?: readonly string[];
  /** Inteiro obrigatório: vazio vira undefined (o schema reclama). */
  ints?: readonly string[];
  /** Inteiro opcional: vazio vira null. */
  optionalInts?: readonly string[];
};

type Payload = Record<string, unknown>;

/**
 * Converte os textos digitados (pt-BR) no payload do servidor: "1.234,56" → "1234.56",
 * "500" → 500. Devolve também os erros de conversão por campo (ex.: valor ambíguo).
 */
export function toPayload(values: Record<string, unknown>, spec: PtBrFormSpec) {
  const payload: Payload = { ...values };
  const errors: Record<string, string> = {};

  const convertDecimal = (name: string, emptyAs: "keep" | "omit") => {
    const parsed = parseDecimalInput(String(values[name] ?? ""));
    if (!parsed.ok) {
      errors[name] = parsed.message;
    } else if (parsed.value === "" && emptyAs === "omit") {
      delete payload[name];
    } else {
      payload[name] = parsed.value;
    }
  };
  for (const name of spec.decimals ?? []) convertDecimal(name, "keep");
  for (const name of spec.optionalDecimals ?? []) convertDecimal(name, "keep");
  for (const name of spec.defaultedDecimals ?? []) convertDecimal(name, "omit");

  const convertInt = (name: string, emptyAs: undefined | null) => {
    const text = String(values[name] ?? "").trim();
    payload[name] = text === "" ? emptyAs : Number(text);
  };
  for (const name of spec.ints ?? []) convertInt(name, undefined);
  for (const name of spec.optionalInts ?? []) convertInt(name, null);

  return { payload, errors };
}

/**
 * Resolver do React Hook Form: converte os textos pt-BR e valida com o MESMO schema do servidor
 * (sem duplicar regras). Erros de conversão (valor ambíguo etc.) têm prioridade no campo.
 */
export function createPtBrResolver<TValues extends FieldValues>(
  schema: z.ZodType,
  spec: PtBrFormSpec,
): Resolver<TValues> {
  // Os generics do zodResolver são estreitos demais para um resolver reutilizável: cast só aqui.
  const validate = zodResolver(schema as never) as unknown as Resolver<FieldValues>;

  return async (values, context, options) => {
    const { payload, errors } = toPayload(values, spec);
    const result = await validate(
      payload,
      context,
      options as unknown as ResolverOptions<FieldValues>,
    );

    const conversionErrors = Object.entries(errors);
    if (conversionErrors.length === 0) return result as ResolverResult<TValues>;

    const merged = { ...result.errors };
    for (const [name, message] of conversionErrors) merged[name] = { type: "validate", message };
    return { values: {}, errors: merged } as ResolverResult<TValues>;
  };
}
