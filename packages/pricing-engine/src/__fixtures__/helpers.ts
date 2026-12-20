import golden from "./golden.json";
import type { PricingInput } from "../validators/input";
import type { PricingResult } from "../types";

export type GoldenScenario = {
  name: string;
  input: PricingInput;
  expected: Omit<PricingResult, "engineVersion">;
};

export const goldenScenarios = golden as unknown as GoldenScenario[];

/** Entradas dos cenários escritos à mão (os 4 primeiros do arquivo golden). */
export const scenarioA = goldenScenarios[0]!.input;
export const scenarioB = (quantity: number): PricingInput => ({
  ...(goldenScenarios[1]!.input as PricingInput),
  quantity,
});

export function withoutVersion(result: PricingResult) {
  const copy: Partial<PricingResult> = { ...result };
  delete copy.engineVersion;
  return copy;
}
