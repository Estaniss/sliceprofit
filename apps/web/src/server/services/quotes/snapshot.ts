import type { PricingInput, PricingResult } from "@sliceprofit/pricing-engine";

/** O que fica gravado em cada versão: tudo o que é preciso para reproduzir o cálculo. */
export type QuoteSnapshot = {
  /** Pedido da calculadora (IDs e quantidades), sem desconto. */
  request: Record<string, unknown>;
  /** Entrada EXATA do motor, com os preços e parâmetros vigentes no momento. */
  engineInput: PricingInput;
  result: PricingResult;
  partName: string | null;
  printerName: string;
  profileName: string;
};

/** Linhas normalizadas do snapshot (consulta e PDF). Função pura: só reorganiza dados já calculados. */
export function snapshotLines({
  engineInput,
  result,
}: Pick<QuoteSnapshot, "engineInput" | "result">) {
  return {
    materials: engineInput.materials.map((material, index) => {
      const detail = result.materials[index]!;
      return {
        position: index,
        label: material.label,
        gramsPerUnit: material.grams,
        costPerGram: detail.costPerGram,
        wasteFactor: detail.wasteFactor,
        wasteIncluded: material.wasteIncludedInConsumption ?? false,
        costPerUnit: detail.costPerUnit,
      };
    }),
    operations: (engineInput.labor ?? []).map((line, index) => ({
      position: index,
      label: line.label,
      scope: line.scope ?? "UNIT",
      billing: line.billing,
      minutes: line.billing === "TIME" ? line.minutes : null,
      amount: line.billing === "FIXED" ? line.amount : null,
    })),
    extras: (engineInput.extras ?? []).map((line, index) => ({
      position: index,
      label: line.label,
      scope: line.scope ?? "UNIT",
      quantity: line.quantity,
      unitPrice: line.unitPrice,
    })),
  };
}
