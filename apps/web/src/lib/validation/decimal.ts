import Decimal from "decimal.js";
import { z } from "zod";

const DECIMAL_PATTERN = /^\d+(\.\d+)?$/;

type DecimalOptions = {
  label: string;
  /** Máximo de dígitos antes da vírgula (de acordo com o NUMERIC do banco). */
  integerDigits: number;
  /** Casas decimais permitidas. */
  scale: number;
  min?: string;
  minExclusive?: boolean;
  max?: string;
  maxExclusive?: boolean;
};

/**
 * Valor decimal como TEXTO ("89.90"), nunca como Number: dinheiro e medidas não passam por ponto
 * flutuante. A conversão de "1.234,56" (pt-BR) para "1234.56" é responsabilidade do formulário.
 */
export function decimalString(options: DecimalOptions) {
  const { label, integerDigits, scale, min, minExclusive, max, maxExclusive } = options;
  return z
    .string({ error: `${label}: informe um valor.` })
    .trim()
    .regex(DECIMAL_PATTERN, `${label}: use apenas números, com ponto decimal (ex.: 12.50).`)
    .superRefine((value, ctx) => {
      // O Zod continua executando as verificações após o regex falhar; sem esta guarda,
      // "1,5" ou "abc" chegariam ao Decimal e lançariam exceção em vez de erro de validação.
      if (!DECIMAL_PATTERN.test(value)) return;
      const [integerPart = "", fraction = ""] = value.split(".");
      if (integerPart.replace(/^0+(?=\d)/, "").length > integerDigits) {
        ctx.addIssue({ code: "custom", message: `${label}: valor muito alto.` });
        return;
      }
      if (fraction.length > scale) {
        ctx.addIssue({
          code: "custom",
          message: `${label}: use no máximo ${scale} casa${scale === 1 ? "" : "s"} decimai${scale === 1 ? "l" : "s"}.`,
        });
        return;
      }
      const number = new Decimal(value);
      if (min !== undefined && (minExclusive ? number.lte(min) : number.lt(min))) {
        ctx.addIssue({
          code: "custom",
          message: minExclusive
            ? `${label}: deve ser maior que ${min}.`
            : `${label}: não pode ser menor que ${min}.`,
        });
      }
      if (max !== undefined && (maxExclusive ? number.gte(max) : number.gt(max))) {
        ctx.addIssue({
          code: "custom",
          message: maxExclusive
            ? `${label}: deve ser menor que ${max}.`
            : `${label}: não pode ser maior que ${max}.`,
        });
      }
    });
}

/** Decimal opcional: vazio/ausente vira `null` (e limpa o campo numa edição). */
export function optionalDecimalString(options: DecimalOptions) {
  return z
    .string()
    .trim()
    .optional()
    .transform((value) => (value === "" ? undefined : value))
    .pipe(decimalString(options).optional())
    .transform((value) => value ?? null);
}

/** Texto opcional: vazio/ausente vira `null`. */
export function optionalText(max: number, label: string) {
  return z
    .string()
    .trim()
    .max(max, `${label}: use no máximo ${max} caracteres.`)
    .optional()
    .transform((value) => (value ? value : null));
}

export function optionalPositiveInt(label: string, max: number) {
  return z
    .number({ error: `${label}: informe um número inteiro.` })
    .int(`${label}: informe um número inteiro.`)
    .positive(`${label}: deve ser maior que zero.`)
    .max(max, `${label}: valor muito alto.`)
    .nullish()
    .transform((value) => value ?? null);
}

export function positiveInt(label: string, max: number) {
  return z
    .number({ error: `${label}: informe um número inteiro.` })
    .int(`${label}: informe um número inteiro.`)
    .positive(`${label}: deve ser maior que zero.`)
    .max(max, `${label}: valor muito alto.`);
}
