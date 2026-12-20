import { describe, expect, it } from "vitest";
import { goldenScenarios, withoutVersion } from "../__fixtures__/helpers";
import { calculatePrice } from "./price";

/**
 * Compara o motor com a implementação de referência INDEPENDENTE (reference/reference.py, em Python
 * com frações exatas) em 64 cenários: 4 escritos à mão e 60 aleatórios com semente fixa.
 */
describe("motor × referência independente", () => {
  it("há cenários carregados", () => {
    expect(goldenScenarios.length).toBeGreaterThanOrEqual(64);
  });

  it.each(goldenScenarios.map((scenario) => [scenario.name, scenario] as const))(
    "%s",
    (_name, scenario) => {
      expect(withoutVersion(calculatePrice(scenario.input))).toEqual(scenario.expected);
    },
  );
});
