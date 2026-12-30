import "server-only";
import {
  evaluatePrice,
  type PriceEvaluation,
  type PricingResult,
} from "@sliceprofit/pricing-engine";
import { z } from "zod";
import {
  QUOTE_TRANSITIONS,
  quoteStatusSchema,
  saveQuoteSchema,
  updateQuoteSchema,
} from "@/features/quotes/schemas";
import type { Prisma, QuoteStatus } from "@/generated/prisma/client";
import { withTenant, type TenantTransaction } from "@/server/db/tenant";
import { ConflictError, NotFoundError, ValidationError } from "@/server/errors";
import type { AccountContext } from "@/server/repositories/account";
import { calculateDetailed } from "@/server/services/calculator";
import {
  toQuoteSummaryDto,
  toQuoteVersionDetailDto,
  toQuoteVersionSummaryDto,
  type QuoteDetailDto,
  type QuoteSummaryDto,
} from "./dto";
import { snapshotLines, type QuoteSnapshot } from "./snapshot";

const idSchema = z.uuid();
const versionInclude = { createdBy: { select: { id: true, name: true } } } as const;
const detailInclude = {
  ...versionInclude,
  items: { include: { materials: true, operations: true, extras: true } },
} as const;

const json = (value: unknown) => value as Prisma.InputJsonValue;

function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    throw new ValidationError(z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);
  return parsed.data;
}

function parseId(id: string): string {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) throw new NotFoundError("Orçamento não encontrado.");
  return parsed.data;
}

/** Serializa operações que gravam no mesmo escopo (número do orçamento por organização; versões por orçamento). */
async function lock(tx: TenantTransaction, key: string, scope: number) {
  await tx.$executeRaw`select pg_advisory_xact_lock(hashtextextended(${key}, ${scope}))`;
}

async function nextNumber(tx: TenantTransaction, organizationId: string): Promise<number> {
  await lock(tx, organizationId, 2);
  const { _max } = await tx.quote.aggregate({ where: { organizationId }, _max: { number: true } });
  return (_max.number ?? 0) + 1;
}

async function assertActiveCustomer(
  tx: TenantTransaction,
  organizationId: string,
  customerId: string,
) {
  const customer = await tx.customer.findFirst({
    where: { id: customerId, organizationId, status: "ACTIVE" },
    select: { id: true },
  });
  if (!customer) throw new ValidationError({ customerId: ["Cliente não encontrado ou inativo."] });
}

/** Preço final: vazio = sugerido; informado = reavaliado pelo motor e nunca abaixo do mínimo. */
function finalEvaluation(result: PricingResult, finalUnitPrice: string | null): PriceEvaluation {
  if (finalUnitPrice === null) return result.suggested;
  const evaluation = evaluatePrice(result, finalUnitPrice);
  if (evaluation.belowMinimum) {
    throw new ValidationError({
      finalUnitPrice: [
        `O preço final não pode ficar abaixo do mínimo (R$ ${result.minimum.unitPrice}).`,
      ],
    });
  }
  return evaluation;
}

async function snapshotFromCalculation(
  account: AccountContext,
  calculation: unknown,
): Promise<QuoteSnapshot> {
  const { data, request, engineInput } = await calculateDetailed(account, calculation);
  const requestWithoutDiscount: Record<string, unknown> = { ...request };
  delete requestWithoutDiscount.discount;
  return {
    request: requestWithoutDiscount,
    engineInput,
    result: data.result,
    partName: data.context.partName,
    printerName: data.context.printerName,
    profileName: data.context.profileName,
  };
}

type InsertVersionArgs = {
  organizationId: string;
  userId: string;
  quoteId: string;
  versionNumber: number;
  itemName: string;
  snapshot: QuoteSnapshot;
  evaluation: PriceEvaluation;
  notes: string | null;
};

/** Grava uma versão IMUTÁVEL com o snapshot completo e as linhas normalizadas. */
async function insertVersion(tx: TenantTransaction, args: InsertVersionArgs) {
  const { organizationId, snapshot, evaluation } = args;
  const { result, engineInput } = snapshot;

  const version = await tx.quoteVersion.create({
    data: {
      organizationId,
      quoteId: args.quoteId,
      versionNumber: args.versionNumber,
      engineVersion: result.engineVersion,
      requestSnapshot: json(snapshot.request),
      inputSnapshot: json(engineInput),
      resultSnapshot: json(result),
      quantity: result.quantity,
      totalCost: result.totalCost,
      minimumUnitPrice: result.minimum.unitPrice,
      suggestedUnitPrice: result.suggested.unitPrice,
      suggestedTotalPrice: result.suggested.totalPrice,
      finalUnitPrice: evaluation.unitPrice,
      finalTotalPrice: evaluation.totalPrice,
      estimatedProfit: evaluation.profit,
      effectiveMarginPct: evaluation.effectiveMarginPct,
      notes: args.notes,
      createdById: args.userId,
    },
    select: { id: true },
  });

  const item = await tx.quoteItem.create({
    data: {
      organizationId,
      versionId: version.id,
      position: 0,
      name: args.itemName,
      quantity: result.quantity,
      printerName: snapshot.printerName,
      profileName: snapshot.profileName,
      printTimeHours: engineInput.printTimeHours,
    },
    select: { id: true },
  });

  const lines = snapshotLines(snapshot);
  const base = { organizationId, itemId: item.id };
  await tx.quoteMaterial.createMany({
    data: lines.materials.map((line) => ({ ...base, ...line })),
  });
  await tx.quoteOperation.createMany({
    data: lines.operations.map((line) => ({ ...base, ...line })),
  });
  await tx.quoteExtra.createMany({ data: lines.extras.map((line) => ({ ...base, ...line })) });
}

/**
 * Salva um novo orçamento: recalcula NO SERVIDOR (os preços vêm dos cadastros de agora), grava a
 * versão 1 com o snapshot e devolve o detalhe. Qualquer papel pode salvar.
 */
export async function saveQuote(
  account: AccountContext,
  rawInput: unknown,
): Promise<QuoteDetailDto> {
  const input = parse(saveQuoteSchema, rawInput);
  const snapshot = await snapshotFromCalculation(account, input.calculation);
  const evaluation = finalEvaluation(snapshot.result, input.finalUnitPrice);
  const title = input.title ?? snapshot.partName ?? "Orçamento sem nome";
  const organizationId = account.organization.id;

  const quoteId = await withTenant(account.user.id, async (tx) => {
    if (input.customerId) await assertActiveCustomer(tx, organizationId, input.customerId);
    const quote = await tx.quote.create({
      data: {
        organizationId,
        number: await nextNumber(tx, organizationId),
        title,
        customerId: input.customerId,
        status: "DRAFT",
        currentVersion: 1,
        createdById: account.user.id,
      },
      select: { id: true },
    });
    await insertVersion(tx, {
      organizationId,
      userId: account.user.id,
      quoteId: quote.id,
      versionNumber: 1,
      itemName: snapshot.partName ?? title,
      snapshot,
      evaluation,
      notes: input.notes,
    });
    return quote.id;
  });
  return getQuote(account, quoteId);
}

/**
 * Nova versão de um orçamento em RASCUNHO. As versões anteriores nunca mudam. O cálculo usa os
 * cadastros de agora: é uma ação explícita do usuário, nunca uma atualização silenciosa.
 */
export async function addQuoteVersion(
  account: AccountContext,
  quoteId: string,
  rawInput: unknown,
): Promise<QuoteDetailDto> {
  const id = parseId(quoteId);
  const input = parse(
    saveQuoteSchema.pick({ calculation: true, finalUnitPrice: true, notes: true }),
    rawInput,
  );
  const snapshot = await snapshotFromCalculation(account, input.calculation);
  const evaluation = finalEvaluation(snapshot.result, input.finalUnitPrice);
  const organizationId = account.organization.id;

  await withTenant(account.user.id, async (tx) => {
    await lock(tx, id, 3);
    const quote = await tx.quote.findFirst({ where: { id, organizationId } });
    if (!quote) throw new NotFoundError("Orçamento não encontrado.");
    if (quote.status !== "DRAFT") {
      throw new ConflictError("Volte o orçamento para rascunho antes de criar uma nova versão.");
    }
    const versionNumber = quote.currentVersion + 1;
    await insertVersion(tx, {
      organizationId,
      userId: account.user.id,
      quoteId: id,
      versionNumber,
      itemName: snapshot.partName ?? quote.title,
      snapshot,
      evaluation,
      notes: input.notes,
    });
    await tx.quote.updateMany({
      where: { id, organizationId },
      data: { currentVersion: versionNumber },
    });
  });
  return getQuote(account, id);
}

/**
 * Duplica o orçamento: copia o snapshot da versão atual, SEM recalcular, para um novo rascunho
 * (versão 1). Para atualizar valores com os cadastros de agora, crie uma nova versão.
 */
export async function duplicateQuote(
  account: AccountContext,
  quoteId: string,
): Promise<QuoteDetailDto> {
  const id = parseId(quoteId);
  const organizationId = account.organization.id;

  const newId = await withTenant(account.user.id, async (tx) => {
    const source = await tx.quote.findFirst({ where: { id, organizationId } });
    if (!source) throw new NotFoundError("Orçamento não encontrado.");
    const version = await tx.quoteVersion.findFirstOrThrow({
      where: { quoteId: id, organizationId, versionNumber: source.currentVersion },
      include: { items: { include: { materials: true, operations: true, extras: true } } },
    });
    const sourceItem = version.items[0];
    if (!sourceItem) throw new Error("Versão sem item.");

    const copy = await tx.quote.create({
      data: {
        organizationId,
        number: await nextNumber(tx, organizationId),
        title: `${source.title.slice(0, 150)} (cópia)`,
        customerId: source.customerId,
        status: "DRAFT",
        currentVersion: 1,
        duplicatedFromId: source.id,
        createdById: account.user.id,
      },
      select: { id: true },
    });
    const newVersion = await tx.quoteVersion.create({
      data: {
        organizationId,
        quoteId: copy.id,
        versionNumber: 1,
        engineVersion: version.engineVersion,
        requestSnapshot: json(version.requestSnapshot),
        inputSnapshot: json(version.inputSnapshot),
        resultSnapshot: json(version.resultSnapshot),
        quantity: version.quantity,
        totalCost: version.totalCost,
        minimumUnitPrice: version.minimumUnitPrice,
        suggestedUnitPrice: version.suggestedUnitPrice,
        suggestedTotalPrice: version.suggestedTotalPrice,
        finalUnitPrice: version.finalUnitPrice,
        finalTotalPrice: version.finalTotalPrice,
        estimatedProfit: version.estimatedProfit,
        effectiveMarginPct: version.effectiveMarginPct,
        notes: version.notes,
        createdById: account.user.id,
      },
      select: { id: true },
    });
    const newItem = await tx.quoteItem.create({
      data: {
        organizationId,
        versionId: newVersion.id,
        position: sourceItem.position,
        name: sourceItem.name,
        quantity: sourceItem.quantity,
        printerName: sourceItem.printerName,
        profileName: sourceItem.profileName,
        printTimeHours: sourceItem.printTimeHours,
      },
      select: { id: true },
    });
    const base = { organizationId, itemId: newItem.id };
    await tx.quoteMaterial.createMany({
      data: sourceItem.materials.map((line) => ({
        ...base,
        position: line.position,
        label: line.label,
        gramsPerUnit: line.gramsPerUnit,
        costPerGram: line.costPerGram,
        wasteFactor: line.wasteFactor,
        wasteIncluded: line.wasteIncluded,
        costPerUnit: line.costPerUnit,
      })),
    });
    await tx.quoteOperation.createMany({
      data: sourceItem.operations.map((line) => ({
        ...base,
        position: line.position,
        label: line.label,
        scope: line.scope,
        billing: line.billing,
        minutes: line.minutes,
        amount: line.amount,
      })),
    });
    await tx.quoteExtra.createMany({
      data: sourceItem.extras.map((line) => ({
        ...base,
        position: line.position,
        label: line.label,
        scope: line.scope,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
      })),
    });
    return copy.id;
  });
  return getQuote(account, newId);
}

/** Muda o status respeitando as transições permitidas (ver QUOTE_TRANSITIONS). */
export async function setQuoteStatus(
  account: AccountContext,
  quoteId: string,
  rawStatus: unknown,
): Promise<QuoteDetailDto> {
  const id = parseId(quoteId);
  const next = quoteStatusSchema.parse(rawStatus) as QuoteStatus;
  const organizationId = account.organization.id;

  await withTenant(account.user.id, async (tx) => {
    const quote = await tx.quote.findFirst({ where: { id, organizationId } });
    if (!quote) throw new NotFoundError("Orçamento não encontrado.");
    if (quote.status === next) return;
    if (!QUOTE_TRANSITIONS[quote.status].includes(next)) {
      throw new ConflictError("Essa mudança de status não é permitida.");
    }
    const now = new Date();
    const { count } = await tx.quote.updateMany({
      // condição de status garante que ninguém mudou o orçamento no meio do caminho
      where: { id, organizationId, status: quote.status },
      data: {
        status: next,
        ...(next === "SENT" ? { sentAt: now } : {}),
        decidedAt: next === "APPROVED" || next === "REJECTED" ? now : null,
      },
    });
    if (count === 0)
      throw new ConflictError("O orçamento foi alterado por outra pessoa. Recarregue a página.");
  });
  return getQuote(account, id);
}

/** Título e cliente de um orçamento em rascunho. `title` vazio mantém o atual; `customerId` vazio remove o cliente. */
export async function updateQuoteDetails(
  account: AccountContext,
  quoteId: string,
  rawInput: unknown,
): Promise<QuoteDetailDto> {
  const id = parseId(quoteId);
  const input = parse(updateQuoteSchema, rawInput);
  const organizationId = account.organization.id;

  await withTenant(account.user.id, async (tx) => {
    const quote = await tx.quote.findFirst({ where: { id, organizationId } });
    if (!quote) throw new NotFoundError("Orçamento não encontrado.");
    if (quote.status !== "DRAFT")
      throw new ConflictError("Só é possível editar um orçamento em rascunho.");
    if (input.customerId) await assertActiveCustomer(tx, organizationId, input.customerId);
    await tx.quote.updateMany({
      where: { id, organizationId },
      data: { ...(input.title ? { title: input.title } : {}), customerId: input.customerId },
    });
  });
  return getQuote(account, id);
}

const listFilterSchema = z.object({
  status: quoteStatusSchema.optional(),
  customerId: idSchema.optional(),
  search: z.string().trim().max(100).optional(),
});

/** Histórico de orçamentos (mais recentes primeiro, até 200). */
export async function listQuotes(
  account: AccountContext,
  rawFilters: unknown = {},
): Promise<QuoteSummaryDto[]> {
  const filters = parse(listFilterSchema, rawFilters);
  const organizationId = account.organization.id;
  const search = filters.search;
  const asNumber = search && /^\d+$/.test(search) ? Number(search) : null;

  return withTenant(account.user.id, async (tx) => {
    const quotes = await tx.quote.findMany({
      where: {
        organizationId,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.customerId ? { customerId: filters.customerId } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: "insensitive" as const } },
                { customer: { name: { contains: search, mode: "insensitive" as const } } },
                ...(asNumber !== null ? [{ number: asNumber }] : []),
              ],
            }
          : {}),
      },
      include: {
        customer: { select: { id: true, name: true } },
        versions: { include: versionInclude, orderBy: { versionNumber: "desc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return quotes.map(toQuoteSummaryDto);
  });
}

/** Orçamento com todas as versões e o detalhe de uma delas (padrão: a atual). */
export async function getQuote(
  account: AccountContext,
  quoteId: string,
  versionNumber?: number,
): Promise<QuoteDetailDto> {
  const id = parseId(quoteId);
  const organizationId = account.organization.id;

  return withTenant(account.user.id, async (tx) => {
    const quote = await tx.quote.findFirst({
      where: { id, organizationId },
      include: {
        customer: { select: { id: true, name: true } },
        versions: { include: versionInclude, orderBy: { versionNumber: "desc" } },
      },
    });
    if (!quote) throw new NotFoundError("Orçamento não encontrado.");

    const detail = await tx.quoteVersion.findFirst({
      where: { quoteId: id, organizationId, versionNumber: versionNumber ?? quote.currentVersion },
      include: detailInclude,
    });
    if (!detail) throw new NotFoundError("Versão não encontrada.");

    return {
      quote: toQuoteSummaryDto(quote),
      versions: quote.versions.map(toQuoteVersionSummaryDto),
      version: toQuoteVersionDetailDto(detail),
    };
  });
}

export type { QuoteDetailDto, QuoteSummaryDto } from "./dto";
