export type DecimalParseResult = { ok: true; value: string } | { ok: false; message: string };

const GROUPED_THOUSANDS = /^[1-9]\d{0,2}(\.\d{3})+$/;
const AMBIGUOUS_MESSAGE =
  "Valor ambíguo: use vírgula para decimais (ex.: 1,5) ou escreva 1.000,00 para mil.";
const INVALID_MESSAGE = "Informe um número válido (ex.: 1.234,56).";

const invalid = (message = INVALID_MESSAGE): DecimalParseResult => ({ ok: false, message });
const count = (text: string, char: string) => text.split(char).length - 1;

/**
 * Converte o que o usuário digitou (pt-BR) para o texto decimal do servidor ("1234.56").
 *
 *  - Com vírgula: vírgula é o decimal e pontos são separadores de milhar ("1.234,56" → "1234.56").
 *  - Sem vírgula: um ponto é decimal ("89.90"), exceto quando parece milhar ("1.800", "10.500"):
 *    esse caso é recusado como ambíguo, para nunca gravar R$ 1,80 quando se queria R$ 1.800.
 *
 * Vazio devolve "" (quem chama decide se é obrigatório). Nunca usa Number/parseFloat.
 */
export function parseDecimalInput(raw: string): DecimalParseResult {
  const text = raw.replace(/\s+/g, "").replace(/^R\$/i, "");
  if (text === "") return { ok: true, value: "" };
  if (!/^[\d.,]+$/.test(text)) return invalid();

  const commas = count(text, ",");
  if (commas > 1) return invalid();

  if (commas === 1) {
    const [rawInteger = "", fraction = ""] = text.split(",");
    if (fraction.includes(".") || (rawInteger === "" && fraction === "")) return invalid();
    let integer = rawInteger;
    if (integer.includes(".")) {
      if (!GROUPED_THOUSANDS.test(integer)) return invalid();
      integer = integer.replaceAll(".", "");
    }
    if (integer === "") integer = "0";
    if (!/^\d+$/.test(integer)) return invalid();
    return { ok: true, value: fraction === "" ? integer : `${integer}.${fraction}` };
  }

  const dots = count(text, ".");
  if (dots === 0) return { ok: true, value: text };
  if (dots === 1) {
    const [integer = "", fraction = ""] = text.split(".");
    if (fraction.length === 3 && /^[1-9]\d{0,2}$/.test(integer)) return invalid(AMBIGUOUS_MESSAGE);
    if (integer === "" || fraction === "") return invalid();
    return { ok: true, value: text };
  }
  return GROUPED_THOUSANDS.test(text) ? { ok: true, value: text.replaceAll(".", "") } : invalid();
}

function groupThousands(integer: string): string {
  return integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * "1800.50" → "1.800,50". Formatação só de exibição, feita sobre o texto (sem Number).
 * `minFraction` remove zeros à direita além desse mínimo ("0.089900" com 2 → "0,0899").
 */
export function formatDecimalPtBR(value: string | null | undefined, minFraction?: number): string {
  if (value === null || value === undefined || value === "") return "";
  const [integer = "0", fraction = ""] = value.split(".");
  let digits = fraction;
  if (minFraction !== undefined) {
    digits = fraction.replace(/0+$/, "");
    if (digits.length < minFraction) digits = digits.padEnd(minFraction, "0");
  }
  const grouped = groupThousands(integer);
  return digits === "" ? grouped : `${grouped},${digits}`;
}

export function formatBRL(value: string | null | undefined, minFraction = 2): string {
  const formatted = formatDecimalPtBR(value, minFraction);
  return formatted === "" ? "" : `R$ ${formatted}`;
}

/** True para "0", "0.00", "0,0"... Comparação sobre o texto, sem Number. */
export function isZeroDecimal(value: string | null | undefined): boolean {
  return value === null || value === undefined || /^0*([.,]0*)?$/.test(value);
}
