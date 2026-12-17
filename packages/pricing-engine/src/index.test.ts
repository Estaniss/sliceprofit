import { describe, expect, it } from "vitest";
import { ENGINE_VERSION } from "./index";

describe("pricing-engine", () => {
  it("expõe a versão do motor em formato semver", () => {
    expect(ENGINE_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
