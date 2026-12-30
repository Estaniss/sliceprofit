import "server-only";
import type { PricingInput, PricingResult } from "@sliceprofit/pricing-engine";
import type {
  Customer,
  Quote,
  QuoteExtra,
  QuoteItem,
  QuoteMaterial,
  QuoteOperation,
  QuoteVersion,
} from "@/generated/prisma/client";

type Fixed = { toFixed(places: number): string };
const money = (value: Fixed) => value.toFixed(2);

export function toQuoteVersionSummaryDto(
  version: QuoteVersion & { createdBy: { id: string; name: string } },
) {
  return {
    versionNumber: version.versionNumber,
    engineVersion: version.engineVersion,
    quantity: version.quantity,
    totalCost: money(version.totalCost),
    minimumUnitPrice: money(version.minimumUnitPrice),
    suggestedUnitPrice: money(version.suggestedUnitPrice),
    suggestedTotalPrice: money(version.suggestedTotalPrice),
    finalUnitPrice: money(version.finalUnitPrice),
    finalTotalPrice: money(version.finalTotalPrice),
    estimatedProfit: money(version.estimatedProfit),
    effectiveMarginPct: money(version.effectiveMarginPct),
    notes: version.notes,
    createdAt: version.createdAt.toISOString(),
    createdBy: { id: version.createdBy.id, name: version.createdBy.name },
  };
}
export type QuoteVersionSummaryDto = ReturnType<typeof toQuoteVersionSummaryDto>;

export function toQuoteSummaryDto(
  quote: Quote & {
    customer: Pick<Customer, "id" | "name"> | null;
    versions: (QuoteVersion & { createdBy: { id: string; name: string } })[];
  },
) {
  const latest = quote.versions.find((version) => version.versionNumber === quote.currentVersion);
  if (!latest) throw new Error(`Orçamento ${quote.id} sem a versão ${quote.currentVersion}.`);
  return {
    id: quote.id,
    number: quote.number,
    title: quote.title,
    status: quote.status,
    customer: quote.customer ? { id: quote.customer.id, name: quote.customer.name } : null,
    currentVersion: quote.currentVersion,
    duplicatedFromId: quote.duplicatedFromId,
    sentAt: quote.sentAt?.toISOString() ?? null,
    decidedAt: quote.decidedAt?.toISOString() ?? null,
    createdAt: quote.createdAt.toISOString(),
    updatedAt: quote.updatedAt.toISOString(),
    latest: toQuoteVersionSummaryDto(latest),
  };
}
export type QuoteSummaryDto = ReturnType<typeof toQuoteSummaryDto>;

type ItemWithLines = QuoteItem & {
  materials: QuoteMaterial[];
  operations: QuoteOperation[];
  extras: QuoteExtra[];
};

export function toQuoteVersionDetailDto(
  version: QuoteVersion & { createdBy: { id: string; name: string }; items: ItemWithLines[] },
) {
  const item = version.items[0];
  if (!item) throw new Error(`Versão ${version.id} sem item.`);
  return {
    ...toQuoteVersionSummaryDto(version),
    /** Pedido original da calculadora (permite reabrir o cálculo). */
    request: version.requestSnapshot as Record<string, unknown>,
    input: version.inputSnapshot as unknown as PricingInput,
    result: version.resultSnapshot as unknown as PricingResult,
    item: {
      name: item.name,
      quantity: item.quantity,
      printerName: item.printerName,
      profileName: item.profileName,
      printTimeHours: item.printTimeHours.toFixed(4),
      materials: [...item.materials]
        .sort((a, b) => a.position - b.position)
        .map((line) => ({
          label: line.label,
          gramsPerUnit: line.gramsPerUnit.toFixed(3),
          costPerGram: line.costPerGram.toFixed(6),
          wasteFactor: line.wasteFactor.toString(),
          wasteIncluded: line.wasteIncluded,
          costPerUnit: line.costPerUnit.toFixed(4),
        })),
      operations: [...item.operations]
        .sort((a, b) => a.position - b.position)
        .map((line) => ({
          label: line.label,
          scope: line.scope,
          billing: line.billing,
          minutes: line.minutes?.toFixed(2) ?? null,
          amount: line.amount?.toFixed(2) ?? null,
        })),
      extras: [...item.extras]
        .sort((a, b) => a.position - b.position)
        .map((line) => ({
          label: line.label,
          scope: line.scope,
          quantity: line.quantity.toFixed(3),
          unitPrice: line.unitPrice.toFixed(4),
        })),
    },
  };
}
export type QuoteVersionDetailDto = ReturnType<typeof toQuoteVersionDetailDto>;

export type QuoteDetailDto = {
  quote: QuoteSummaryDto;
  versions: QuoteVersionSummaryDto[];
  version: QuoteVersionDetailDto;
};
