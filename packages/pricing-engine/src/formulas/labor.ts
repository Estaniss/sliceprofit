import type { DecimalInstance } from "../decimal";

export type LaborLine =
  { billing: "TIME"; minutes: DecimalInstance } | { billing: "FIXED"; amount: DecimalInstance };

/** Mão de obra: (minutos / 60) × valor da hora, ou o valor fixo da operação. */
export function laborLineCost(line: LaborLine, hourlyRate: DecimalInstance): DecimalInstance {
  return line.billing === "TIME" ? line.minutes.div(60).times(hourlyRate) : line.amount;
}
