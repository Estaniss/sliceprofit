// @vitest-environment node
import { ENGINE_VERSION, calculatePrice } from "@sliceprofit/pricing-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as ClientModule from "@/server/db/client";
import type * as TenantModule from "@/server/db/tenant";
import { ConflictError, NotFoundError, ValidationError } from "@/server/errors";
import type { AccountContext } from "@/server/repositories/account";
import type * as CatalogModule from "@/server/services/catalog";
import {
  calculationB,
  createScenarioB,
  petgB,
  plaB,
  printerB,
  profileB,
  type ScenarioIds,
} from "@/test/fixtures";
import { addTestMember, createTestAccount, integration, useTestDatabase } from "@/test/db";
import type * as QuotesModule from "./index";

describe.skipIf(integration === "skip")("orçamentos: snapshot, versões e histórico", () => {
  let quotes: typeof QuotesModule;
  let catalog: typeof CatalogModule;
  let getDb: typeof ClientModule.getDb;
  let withTenant: typeof TenantModule.withTenant;
  let a: AccountContext;
  let b: AccountContext;
  let memberOfA: AccountContext;
  let ids: ScenarioIds;

  beforeAll(async () => {
    useTestDatabase();
    quotes = await import("./index");
    catalog = await import("@/server/services/catalog");
    ({ getDb } = await import("@/server/db/client"));
    ({ withTenant } = await import("@/server/db/tenant"));
    a = await createTestAccount("alice");
    b = await createTestAccount("bruno");
    memberOfA = await addTestMember(a.organization.id, "MEMBER", "carla");
    ids = await createScenarioB(a);
  });

  afterAll(async () => {
    await getDb().$disconnect();
  });

  const save = (
    account = a,
    extra: Record<string, unknown> = {},
    calc: Record<string, unknown> = {},
  ) => quotes.saveQuote(account, { calculation: calculationB(ids, calc), ...extra });

  describe("salvar (versão 1 com snapshot)", () => {
    it("grava o orçamento como rascunho com o snapshot completo e as linhas", async () => {
      const detail = await save(a, { notes: "Entrega em 5 dias" });
      const { quote, version } = detail;
      expect(quote).toMatchObject({
        status: "DRAFT",
        currentVersion: 1,
        title: "Suporte de fone",
        customer: null,
        sentAt: null,
        decidedAt: null,
      });
      expect(quote.number).toBeGreaterThan(0);

      expect(version).toMatchObject({
        versionNumber: 1,
        engineVersion: ENGINE_VERSION,
        quantity: 1,
        totalCost: "63.38",
        minimumUnitPrice: "82.98",
        suggestedUnitPrice: "120.70",
        finalUnitPrice: "120.70",
        finalTotalPrice: "120.70",
        estimatedProfit: "30.19",
        effectiveMarginPct: "25.01",
        notes: "Entrega em 5 dias",
        createdBy: { name: "alice" },
      });
      expect(version.input.printer).toMatchObject({
        purchasePrice: "3000.00",
        lifespanHours: "10000",
      });
      expect(version.request).toMatchObject({ printerId: ids.printer, quantity: 1 });
      expect(version.request).not.toHaveProperty("discount");

      expect(version.item).toMatchObject({
        name: "Suporte de fone",
        quantity: 1,
        printerName: "Máquina B",
        profileName: "Perfil B",
        printTimeHours: "4.0000",
      });
      expect(version.item.materials).toEqual([
        {
          label: "PLA B",
          gramsPerUnit: "40.000",
          costPerGram: "0.120000",
          wasteFactor: "1.05",
          wasteIncluded: false,
          costPerUnit: "5.0400",
        },
        {
          label: "PETG B",
          gramsPerUnit: "10.000",
          costPerGram: "0.160000",
          wasteFactor: "1",
          wasteIncluded: true,
          costPerUnit: "1.6000",
        },
      ]);
      expect(
        version.item.operations.map((o) => [o.label, o.scope, o.billing, o.minutes, o.amount]),
      ).toEqual([
        ["Preparação", "JOB", "TIME", "30.00", null],
        ["Remover da mesa", "ATTEMPT", "TIME", "6.00", null],
        ["Lixamento", "UNIT", "TIME", "12.00", null],
        ["Embalagem", "UNIT", "FIXED", null, "2.50"],
      ]);
      expect(version.item.extras.map((e) => [e.label, e.scope, e.quantity, e.unitPrice])).toEqual([
        ["Parafuso", "UNIT", "4.000", "0.2500"],
        ["Caixa de envio", "JOB", "1.000", "3.5000"],
      ]);
    });

    it("o snapshot reproduz o cálculo: recalcular a entrada gravada dá o resultado gravado", async () => {
      const { version } = await save();
      expect(calculatePrice(version.input)).toEqual(version.result);
    });

    it("título explícito tem prioridade sobre o nome da peça; sem nome usa um padrão", async () => {
      expect((await save(a, { title: "Orçamento do João" })).quote.title).toBe("Orçamento do João");
      expect((await save(a, {}, { partName: "" })).quote.title).toBe("Orçamento sem nome");
    });

    it("os preços do pedido vêm dos cadastros: valores forjados no pedido são ignorados", async () => {
      const honest = await save();
      const forged = await quotes.saveQuote(a, {
        calculation: calculationB(ids, {
          materials: [
            { materialId: ids.pla, grams: "40", purchasePrice: "0.01" },
            { materialId: ids.petg, grams: "10", wasteIncludedInConsumption: true },
          ],
        }),
        totalCost: "0.01",
      });
      expect(forged.version.totalCost).toBe(honest.version.totalCost);
    });

    it("cálculo inválido volta como erro de campo e não grava nada", async () => {
      const before = (await quotes.listQuotes(a)).length;
      await expect(
        quotes.saveQuote(a, {
          calculation: calculationB(ids, { printTime: { hours: 0, minutes: 0 } }),
        }),
      ).rejects.toThrow(ValidationError);
      await expect(quotes.saveQuote(a, { calculation: null })).rejects.toThrow(ValidationError);
      expect((await quotes.listQuotes(a)).length).toBe(before);
    });
  });

  describe("preço final", () => {
    it("sem preço final vale o sugerido; com preço informado o motor recalcula lucro e margem", async () => {
      const { version } = await save(a, { finalUnitPrice: "130.00" });
      expect(version).toMatchObject({
        suggestedUnitPrice: "120.70",
        finalUnitPrice: "130.00",
        finalTotalPrice: "130.00",
      });
      // 130,00 − 7,80 − 15,60 − 2,60 − 3,00 − 63,38 = 37,62
      expect(version.estimatedProfit).toBe("37.62");
    });

    it("pode ser exatamente o mínimo; abaixo do mínimo é recusado e nada é gravado", async () => {
      expect((await save(a, { finalUnitPrice: "82.98" })).version.estimatedProfit).toBe("0.00");
      const before = (await quotes.listQuotes(a)).length;
      const error = await save(a, { finalUnitPrice: "82.97" }).catch((e) => e);
      expect(error).toBeInstanceOf(ValidationError);
      expect(error.fieldErrors.finalUnitPrice[0]).toMatch(/abaixo do mínimo \(R\$ 82\.98\)/);
      expect((await quotes.listQuotes(a)).length).toBe(before);
    });

    it("preço com mais de 2 casas é recusado", async () => {
      await expect(save(a, { finalUnitPrice: "120.705" })).rejects.toThrow(ValidationError);
    });
  });

  describe("imutabilidade e versões", () => {
    it("mudar materiais, impressora e perfil depois NÃO altera orçamentos antigos", async () => {
      const original = await save();
      await catalog.printerService.update(a, ids.printer, { ...printerB, purchasePrice: "6000" });
      await catalog.materialService.update(a, ids.pla, { ...plaB, purchasePrice: "240" });
      await catalog.pricingProfileService.update(a, ids.profile, {
        ...profileB,
        profitMarginPct: "30",
      });

      const reread = await quotes.getQuote(a, original.quote.id);
      expect(reread.version).toEqual(original.version);
      expect(reread.version.totalCost).toBe("63.38");

      // um cálculo NOVO usa os cadastros de agora (e dá outro resultado)
      const fresh = await save();
      expect(fresh.version.totalCost).not.toBe("63.38");

      // restaura para os testes seguintes
      await catalog.printerService.update(a, ids.printer, printerB);
      await catalog.materialService.update(a, ids.pla, plaB);
      await catalog.pricingProfileService.update(a, ids.profile, profileB);
    });

    it("nova versão: números incrementam, a anterior permanece e a atual muda", async () => {
      const first = await save();
      const id = first.quote.id;
      const second = await quotes.addQuoteVersion(a, id, {
        calculation: calculationB(ids, { quantity: 5 }),
        notes: "Pedido de 5",
      });

      expect(second.quote.currentVersion).toBe(2);
      expect(second.version).toMatchObject({ versionNumber: 2, quantity: 5, notes: "Pedido de 5" });
      expect(second.versions.map((v) => v.versionNumber)).toEqual([2, 1]);
      const v1 = await quotes.getQuote(a, id, 1);
      expect(v1.version).toEqual(first.version);
      expect(v1.quote.currentVersion).toBe(2);
    });

    it("várias versões ao mesmo tempo não colidem (cada uma recebe o seu número)", async () => {
      const { quote } = await save();
      const results = await Promise.all(
        Array.from({ length: 8 }, (_, index) =>
          quotes.addQuoteVersion(a, quote.id, {
            calculation: calculationB(ids, { quantity: index + 2 }),
          }),
        ),
      );
      expect(results.map((r) => r.version.versionNumber).sort((x, y) => x - y)).toEqual([
        2, 3, 4, 5, 6, 7, 8, 9,
      ]);
      const detail = await quotes.getQuote(a, quote.id);
      expect(detail.versions.map((v) => v.versionNumber)).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
      expect(detail.quote.currentVersion).toBe(9);
    });

    it("só rascunho recebe nova versão; enviado precisa voltar a rascunho antes", async () => {
      const { quote } = await save();
      await quotes.setQuoteStatus(a, quote.id, "SENT");
      await expect(
        quotes.addQuoteVersion(a, quote.id, { calculation: calculationB(ids) }),
      ).rejects.toThrow(ConflictError);
      await quotes.setQuoteStatus(a, quote.id, "DRAFT");
      expect(
        (await quotes.addQuoteVersion(a, quote.id, { calculation: calculationB(ids) })).quote
          .currentVersion,
      ).toBe(2);
    });

    it("versão inexistente ou id inválido: não encontrado", async () => {
      const { quote } = await save();
      await expect(quotes.getQuote(a, quote.id, 99)).rejects.toThrow(NotFoundError);
      await expect(quotes.getQuote(a, "1 or 1=1")).rejects.toThrow(NotFoundError);
    });
  });

  describe("status", () => {
    it("fluxo permitido, com datas de envio e decisão", async () => {
      const { quote } = await save();
      const sent = await quotes.setQuoteStatus(a, quote.id, "SENT");
      expect(sent.quote).toMatchObject({ status: "SENT", decidedAt: null });
      expect(sent.quote.sentAt).not.toBeNull();

      const approved = await quotes.setQuoteStatus(a, quote.id, "APPROVED");
      expect(approved.quote.status).toBe("APPROVED");
      expect(approved.quote.decidedAt).not.toBeNull();

      const reopened = await quotes.setQuoteStatus(a, quote.id, "SENT");
      expect(reopened.quote).toMatchObject({ status: "SENT", decidedAt: null });

      expect((await quotes.setQuoteStatus(a, quote.id, "REJECTED")).quote.status).toBe("REJECTED");
    });

    it("transições proibidas e status inválido", async () => {
      const { quote } = await save();
      await expect(quotes.setQuoteStatus(a, quote.id, "APPROVED")).rejects.toThrow(ConflictError); // rascunho → aprovado
      await quotes.setQuoteStatus(a, quote.id, "SENT");
      await quotes.setQuoteStatus(a, quote.id, "APPROVED");
      await expect(quotes.setQuoteStatus(a, quote.id, "DRAFT")).rejects.toThrow(ConflictError); // aprovado → rascunho
      await expect(quotes.setQuoteStatus(a, quote.id, "ARQUIVADO")).rejects.toThrow();
    });

    it("repetir o mesmo status não faz nada", async () => {
      const { quote } = await save();
      expect((await quotes.setQuoteStatus(a, quote.id, "DRAFT")).quote.status).toBe("DRAFT");
    });
  });

  describe("duplicar", () => {
    it("copia o snapshot SEM recalcular, como novo rascunho de versão 1", async () => {
      const source = await save(a, { notes: "nota" });
      await quotes.setQuoteStatus(a, source.quote.id, "SENT");
      await catalog.materialService.update(a, ids.petg, { ...petgB, purchasePrice: "800" });

      const copy = await quotes.duplicateQuote(a, source.quote.id);
      expect(copy.quote).toMatchObject({
        status: "DRAFT",
        currentVersion: 1,
        duplicatedFromId: source.quote.id,
        title: "Suporte de fone (cópia)",
      });
      expect(copy.quote.number).toBeGreaterThan(source.quote.number);
      expect(copy.versions).toHaveLength(1);
      expect(copy.version).toMatchObject({
        totalCost: source.version.totalCost,
        finalUnitPrice: source.version.finalUnitPrice,
        engineVersion: source.version.engineVersion,
        notes: "nota",
        createdBy: { name: "alice" },
      });
      expect(copy.version.result).toEqual(source.version.result);
      expect(copy.version.item).toEqual(source.version.item);

      // original intacto
      const original = await quotes.getQuote(a, source.quote.id);
      expect(original.quote.status).toBe("SENT");
      expect(original.version).toEqual(source.version);

      await catalog.materialService.update(a, ids.petg, petgB);
    });

    it("duplicar a versão atual (não a primeira)", async () => {
      const first = await save();
      await quotes.addQuoteVersion(a, first.quote.id, {
        calculation: calculationB(ids, { quantity: 5 }),
      });
      const copy = await quotes.duplicateQuote(a, first.quote.id);
      expect(copy.version.quantity).toBe(5);
    });
  });

  describe("numeração", () => {
    it("números únicos e sequenciais mesmo com salvamentos simultâneos", async () => {
      const results = await Promise.all(Array.from({ length: 6 }, () => save(memberOfA)));
      const numbers = results.map((r) => r.quote.number).sort((x, y) => x - y);
      expect(new Set(numbers).size).toBe(6);
      expect(numbers[5]! - numbers[0]!).toBe(5);
    });

    it("cada organização tem a sua numeração", async () => {
      const idsB = await createScenarioB(b);
      const first = await quotes.saveQuote(b, { calculation: calculationB(idsB) });
      expect(first.quote.number).toBe(1);
    });
  });

  describe("clientes", () => {
    it("vincula, troca e remove o cliente em rascunho; filtra por cliente", async () => {
      const customer = await catalog.customerService.create(a, {
        name: "Maria Silva",
        email: "maria@exemplo.com",
        phone: "11 99999-0000",
      });
      const saved = await save(a, { customerId: customer.id });
      expect(saved.quote.customer).toEqual({ id: customer.id, name: "Maria Silva" });

      const other = await catalog.customerService.create(a, { name: "João Souza" });
      const changed = await quotes.updateQuoteDetails(a, saved.quote.id, {
        title: "Novo título",
        customerId: other.id,
      });
      expect(changed.quote).toMatchObject({
        title: "Novo título",
        customer: { name: "João Souza" },
      });
      expect(
        (await quotes.updateQuoteDetails(a, saved.quote.id, { title: "", customerId: "" })).quote,
      ).toMatchObject({ title: "Novo título", customer: null });

      await quotes.updateQuoteDetails(a, saved.quote.id, { customerId: customer.id });
      expect((await quotes.listQuotes(a, { customerId: customer.id })).map((q) => q.id)).toEqual([
        saved.quote.id,
      ]);
    });

    it("cliente de outra organização ou inativo é recusado", async () => {
      const foreign = await catalog.customerService.create(b, { name: "Cliente do Bruno" });
      expect(await save(a, { customerId: foreign.id }).catch((e) => e)).toBeInstanceOf(
        ValidationError,
      );

      const inactive = await catalog.customerService.create(a, { name: "Cliente antigo" });
      await catalog.customerService.setStatus(a, inactive.id, "INACTIVE");
      expect(await save(a, { customerId: inactive.id }).catch((e) => e)).toBeInstanceOf(
        ValidationError,
      );
    });

    it("não edita título nem cliente de orçamento enviado", async () => {
      const { quote } = await save();
      await quotes.setQuoteStatus(a, quote.id, "SENT");
      await expect(quotes.updateQuoteDetails(a, quote.id, { title: "Outro" })).rejects.toThrow(
        ConflictError,
      );
    });

    it("qualquer membro cria e edita clientes (dados de contato validados)", async () => {
      const customer = await catalog.customerService.create(memberOfA, {
        name: "Cliente da Carla",
        email: "  CARLA@Exemplo.com ",
      });
      expect(customer.email).toBe("CARLA@Exemplo.com");
      await expect(
        catalog.customerService.create(memberOfA, { name: "x", email: "sem-arroba" }),
      ).rejects.toThrow(ValidationError);
      await expect(
        catalog.customerService.update(memberOfA, customer.id, { name: "Renomeado" }),
      ).resolves.toMatchObject({ name: "Renomeado" });
    });
  });

  describe("histórico (lista)", () => {
    it("filtra por status e busca por título, cliente ou número; mais recentes primeiro", async () => {
      const customer = await catalog.customerService.create(a, { name: "Cliente Busca" });
      const one = await save(a, { title: "Peça Alfa Única", customerId: customer.id });
      const two = await save(a, { title: "Outra coisa" });
      await quotes.setQuoteStatus(a, two.quote.id, "SENT");

      const all = await quotes.listQuotes(a);
      expect(all[0]!.createdAt >= all[all.length - 1]!.createdAt).toBe(true);

      expect((await quotes.listQuotes(a, { search: "alfa única" })).map((q) => q.id)).toEqual([
        one.quote.id,
      ]);
      expect((await quotes.listQuotes(a, { search: "cliente busca" })).map((q) => q.id)).toEqual([
        one.quote.id,
      ]);
      expect(
        (await quotes.listQuotes(a, { search: String(two.quote.number) })).map((q) => q.id),
      ).toContain(two.quote.id);
      expect(
        (await quotes.listQuotes(a, { status: "SENT" })).every((q) => q.status === "SENT"),
      ).toBe(true);
      expect((await quotes.listQuotes(a, { status: "SENT" })).map((q) => q.id)).toContain(
        two.quote.id,
      );
      expect(await quotes.listQuotes(a, { search: "inexistente-xyz" })).toEqual([]);
    });

    it("o resumo mostra os valores da versão atual", async () => {
      const { quote } = await save();
      await quotes.addQuoteVersion(a, quote.id, {
        calculation: calculationB(ids, { quantity: 5 }),
        finalUnitPrice: "95.00",
      });
      const summary = (await quotes.listQuotes(a)).find((q) => q.id === quote.id)!;
      expect(summary).toMatchObject({
        currentVersion: 2,
        latest: {
          versionNumber: 2,
          quantity: 5,
          finalUnitPrice: "95.00",
          finalTotalPrice: "475.00",
        },
      });
    });
  });

  describe("isolamento e papéis", () => {
    it("outra organização não lê, lista, duplica, muda status nem cria versão", async () => {
      const { quote } = await save();
      await expect(quotes.getQuote(b, quote.id)).rejects.toThrow(NotFoundError);
      await expect(quotes.duplicateQuote(b, quote.id)).rejects.toThrow(NotFoundError);
      await expect(quotes.setQuoteStatus(b, quote.id, "SENT")).rejects.toThrow(NotFoundError);
      await expect(quotes.updateQuoteDetails(b, quote.id, { title: "x" })).rejects.toThrow(
        NotFoundError,
      );
      await expect(
        quotes.addQuoteVersion(b, quote.id, { calculation: calculationB(ids) }),
      ).rejects.toThrow();
      expect((await quotes.listQuotes(b)).map((q) => q.id)).not.toContain(quote.id);
    });

    it("MEMBER trabalha com orçamentos da própria organização (salvar, status, duplicar, nova versão)", async () => {
      const saved = await save(memberOfA);
      expect(saved.version.createdBy.name).toBe("carla");
      await quotes.setQuoteStatus(memberOfA, saved.quote.id, "SENT");
      await quotes.setQuoteStatus(memberOfA, saved.quote.id, "DRAFT");
      await quotes.addQuoteVersion(memberOfA, saved.quote.id, { calculation: calculationB(ids) });
      expect((await quotes.duplicateQuote(memberOfA, saved.quote.id)).quote.status).toBe("DRAFT");
      // e enxerga o que o dono criou
      const owners = await save(a);
      expect((await quotes.getQuote(memberOfA, owners.quote.id)).quote.id).toBe(owners.quote.id);
    });
  });

  describe("banco: integridade e RLS (sem passar pelos serviços)", () => {
    it("versões são imutáveis: UPDATE e DELETE negados ao usuário", async () => {
      const { quote } = await save();
      await expect(
        withTenant(a.user.id, (tx) =>
          tx.$executeRawUnsafe(
            "update public.quote_versions set notes = 'adulterada' where quote_id = $1::uuid",
            quote.id,
          ),
        ),
      ).rejects.toThrow(/permission denied/i);
      await expect(
        withTenant(a.user.id, (tx) =>
          tx.$executeRawUnsafe(
            "delete from public.quote_versions where quote_id = $1::uuid",
            quote.id,
          ),
        ),
      ).rejects.toThrow(/permission denied/i);
      for (const table of [
        "quote_items",
        "quote_materials",
        "quote_operations",
        "quote_extras",
        "quotes",
      ]) {
        await expect(
          withTenant(a.user.id, (tx) => tx.$executeRawUnsafe(`delete from public.${table}`)),
        ).rejects.toThrow(/permission denied/i);
      }
      for (const table of ["quote_items", "quote_materials", "quote_operations", "quote_extras"]) {
        await expect(
          withTenant(a.user.id, (tx) =>
            tx.$executeRawUnsafe(`update public.${table} set organization_id = organization_id`),
          ),
        ).rejects.toThrow(/permission denied/i);
      }
    });

    it("orçamento: número, organização e autor não podem ser alterados", async () => {
      const { quote } = await save();
      for (const column of [
        "number = 999",
        "created_by_id = created_by_id",
        `organization_id = '${b.organization.id}'::uuid`,
      ]) {
        await expect(
          withTenant(a.user.id, (tx) =>
            tx.$executeRawUnsafe(
              `update public.quotes set ${column} where id = $1::uuid`,
              quote.id,
            ),
          ),
        ).rejects.toThrow(/permission denied/i);
      }
    });

    it("não dá para forjar a autoria nem gravar em outra organização", async () => {
      await expect(
        withTenant(a.user.id, (tx) =>
          tx.quote.create({
            data: {
              organizationId: a.organization.id,
              number: 9001,
              title: "forjado",
              createdById: memberOfA.user.id,
            },
          }),
        ),
      ).rejects.toThrow();
      await expect(
        withTenant(a.user.id, (tx) =>
          tx.quote.create({
            data: {
              organizationId: b.organization.id,
              number: 9002,
              title: "invasão",
              createdById: a.user.id,
            },
          }),
        ),
      ).rejects.toThrow();
    });

    it("sem identidade nada é visível; anon não acessa", async () => {
      await save();
      for (const table of ["quotes", "quote_versions", "quote_items", "customers"]) {
        const rows = await getDb().$transaction(async (tx) => {
          await tx.$executeRawUnsafe("set local role authenticated");
          return tx.$queryRawUnsafe(`select id from public.${table}`);
        });
        expect(rows).toEqual([]);
        await expect(
          getDb().$transaction(async (tx) => {
            await tx.$executeRawUnsafe("set local role anon");
            return tx.$queryRawUnsafe(`select id from public.${table}`);
          }),
        ).rejects.toThrow(/permission denied/i);
      }
    });

    it("chave estrangeira composta: uma versão não aponta para orçamento de outra organização", async () => {
      const { quote, version } = await save();
      const row = await getDb().quoteVersion.findFirstOrThrow({
        where: { quoteId: quote.id, versionNumber: version.versionNumber },
      });
      await expect(
        getDb().quoteVersion.create({
          data: {
            organizationId: b.organization.id, // organização errada para esse orçamento
            quoteId: quote.id,
            versionNumber: 50,
            engineVersion: "x",
            requestSnapshot: {},
            inputSnapshot: {},
            resultSnapshot: {},
            quantity: 1,
            totalCost: "1.00",
            minimumUnitPrice: "1.00",
            suggestedUnitPrice: "1.00",
            suggestedTotalPrice: "1.00",
            finalUnitPrice: "1.00",
            finalTotalPrice: "1.00",
            estimatedProfit: "0.00",
            effectiveMarginPct: "0.00",
            createdById: a.user.id,
          },
        }),
      ).rejects.toThrow(/foreign key/i);
      expect(row.id).toBeTruthy();
    });

    it("CHECKs: preço final abaixo do mínimo e data de decisão inconsistente", async () => {
      const { quote, version } = await save();
      await expect(
        getDb().quoteVersion.create({
          data: {
            organizationId: a.organization.id,
            quoteId: quote.id,
            versionNumber: 77,
            engineVersion: "x",
            requestSnapshot: {},
            inputSnapshot: {},
            resultSnapshot: {},
            quantity: 1,
            totalCost: "10.00",
            minimumUnitPrice: "20.00",
            suggestedUnitPrice: "30.00",
            suggestedTotalPrice: "30.00",
            finalUnitPrice: "19.99",
            finalTotalPrice: "19.99",
            estimatedProfit: "0.00",
            effectiveMarginPct: "0.00",
            createdById: a.user.id,
          },
        }),
      ).rejects.toThrow(/final_not_below_minimum|check constraint/i);
      await expect(
        getDb().quote.update({ where: { id: quote.id }, data: { status: "APPROVED" } }),
      ).rejects.toThrow(/decided_at|check constraint/i);
      expect(version.versionNumber).toBe(1);
    });
  });
});
