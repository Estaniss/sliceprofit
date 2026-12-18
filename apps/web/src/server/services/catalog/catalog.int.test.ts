// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { RecordStatus } from "@/generated/prisma/client";
import { addTestMember, createTestAccount, integration, useTestDatabase } from "@/test/db";
import type * as ClientModule from "@/server/db/client";
import type * as TenantModule from "@/server/db/tenant";
import type * as ServicesModule from "./index";
import type { AccountContext } from "@/server/repositories/account";
import { ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";

type Row = { id: string; status: string };
type Service = {
  list(account: AccountContext, status?: RecordStatus | "ALL"): Promise<Row[]>;
  get(account: AccountContext, id: string): Promise<Row>;
  create(account: AccountContext, input: unknown): Promise<Row>;
  update(account: AccountContext, id: string, input: unknown): Promise<unknown>;
  setStatus(account: AccountContext, id: string, status: RecordStatus): Promise<Row>;
};
type Delegate = { create(args: { data: Record<string, unknown> }): Promise<unknown> };

type Entity = {
  label: string;
  table: string;
  service: (s: typeof ServicesModule) => Service;
  delegate: (tx: TenantModule.TenantTransaction) => Delegate;
  valid: Record<string, unknown>;
  /** Campo de texto alterado na edição. */
  changed: Record<string, unknown>;
  /** Linhas que o Zod barraria, mas que o banco também precisa recusar (CHECK). */
  rejectedByDatabase: Record<string, unknown>[];
};

const ENTITIES: Entity[] = [
  {
    label: "impressoras",
    table: "printers",
    service: (s) => s.printerService,
    delegate: (tx) => tx.printer as unknown as Delegate,
    valid: {
      name: "Ender 3",
      manufacturer: "Creality",
      technology: "FDM",
      purchasePrice: "1800.00",
      lifespanHours: 5000,
      averagePowerWatts: "150",
      maintenanceCost: "200",
      maintenanceIntervalHours: 500,
    },
    changed: { name: "Ender 3 V2", manufacturer: "" },
    rejectedByDatabase: [
      { purchasePrice: "-1" },
      { lifespanHours: 0 },
      { averagePowerWatts: "0" },
      { maintenanceCost: "10", maintenanceIntervalHours: null },
      { name: "   " },
    ],
  },
  {
    label: "materiais",
    table: "materials",
    service: (s) => s.materialService,
    delegate: (tx) => tx.material as unknown as Delegate,
    valid: {
      name: "PLA Branco",
      type: "PLA",
      purchasePrice: "89.90",
      netWeight: "1",
      weightUnit: "KG",
      wasteRatePct: "5",
    },
    changed: { name: "PLA Preto", color: "Preto" },
    rejectedByDatabase: [
      { netWeight: "0" },
      { wasteRatePct: "100" },
      { purchasePrice: "-0.01" },
      { density: "0" },
    ],
  },
  {
    label: "itens extras",
    table: "extra_items",
    service: (s) => s.extraItemService,
    delegate: (tx) => tx.extraItem as unknown as Delegate,
    valid: { name: "Parafuso M3", category: "SCREW", unitLabel: "un", unitPrice: "0.1500" },
    changed: { name: "Parafuso M4" },
    rejectedByDatabase: [{ unitPrice: "-0.0001" }, { unitLabel: "   " }],
  },
  {
    label: "operações",
    table: "labor_operations",
    service: (s) => s.laborOperationService,
    delegate: (tx) => tx.laborOperation as unknown as Delegate,
    valid: { name: "Lixamento", kind: "SANDING", billingType: "TIME", defaultMinutes: "15" },
    changed: { name: "Lixamento fino" },
    rejectedByDatabase: [
      { defaultMinutes: null },
      { billingType: "FIXED", defaultMinutes: null, fixedPrice: null },
      { billingType: "FIXED", defaultMinutes: "5", fixedPrice: "10" },
      { fixedPrice: "10" },
    ],
  },
  {
    label: "perfis de precificação",
    table: "pricing_profiles",
    service: (s) => s.pricingProfileService,
    delegate: (tx) => tx.pricingProfile as unknown as Delegate,
    valid: {
      name: "Venda direta",
      profitMarginPct: "40",
      laborHourlyRate: "30",
      energyTariffKwh: "0.95",
      productiveHoursPerMonth: "160",
      taxPct: "6",
    },
    changed: { name: "Marketplace" },
    rejectedByDatabase: [
      { profitMarginPct: "60", taxPct: "30", marketplaceFeePct: "5", paymentFeePct: "5" },
      { failureRatePct: "100" },
      { productiveHoursPerMonth: "0" },
      { productiveHoursPerMonth: "745" },
      { energyTariffKwh: "-1" },
    ],
  },
  {
    label: "despesas indiretas",
    table: "overhead_expenses",
    service: (s) => s.overheadExpenseService,
    delegate: (tx) => tx.overheadExpense as unknown as Delegate,
    valid: { name: "Aluguel", monthlyAmount: "500" },
    changed: { name: "Aluguel do galpão" },
    rejectedByDatabase: [{ monthlyAmount: "-1" }],
  },
];

describe.skipIf(integration === "skip")("cadastros: isolamento, papéis e integridade", () => {
  let services: typeof ServicesModule;
  let getDb: typeof ClientModule.getDb;
  let withTenant: typeof TenantModule.withTenant;
  let a: AccountContext;
  let b: AccountContext;
  let memberOfA: AccountContext;
  let adminOfB: AccountContext;

  beforeAll(async () => {
    useTestDatabase();
    services = await import("./index");
    ({ getDb } = await import("@/server/db/client"));
    ({ withTenant } = await import("@/server/db/tenant"));
    a = await createTestAccount("alice");
    b = await createTestAccount("bruno");
    memberOfA = await addTestMember(a.organization.id, "MEMBER", "carla");
    adminOfB = await addTestMember(b.organization.id, "ADMIN", "davi");
  });

  afterAll(async () => {
    await getDb().$disconnect();
  });

  describe.each(ENTITIES)("$label", (entity) => {
    const svc = () => entity.service(services);

    it("OWNER cria, lê e edita; o registro persiste", async () => {
      const created = await svc().create(a, entity.valid);
      expect(created.status).toBe("ACTIVE");
      expect(created.id).toMatch(/^[0-9a-f-]{36}$/);

      const edited = await svc().update(a, created.id, { ...entity.valid, ...entity.changed });
      expect(edited).toMatchObject({ name: entity.changed.name });

      const reloaded = await svc().get(a, created.id);
      expect(reloaded).toMatchObject({ id: created.id, name: entity.changed.name });
    });

    it("cada organização enxerga só os próprios registros", async () => {
      const mine = await svc().create(a, { ...entity.valid, name: "da Alice" });
      const theirs = await svc().create(b, { ...entity.valid, name: "do Bruno" });

      const listA = (await svc().list(a)).map((r) => r.id);
      const listB = (await svc().list(b)).map((r) => r.id);
      expect(listA).toContain(mine.id);
      expect(listA).not.toContain(theirs.id);
      expect(listB).toContain(theirs.id);
      expect(listB).not.toContain(mine.id);
    });

    it("não lê, edita nem desativa registro de outra organização", async () => {
      const target = await svc().create(a, { ...entity.valid, name: "alvo" });
      await expect(svc().get(b, target.id)).rejects.toThrow(NotFoundError);
      await expect(svc().update(b, target.id, entity.valid)).rejects.toThrow(NotFoundError);
      await expect(svc().setStatus(b, target.id, "INACTIVE")).rejects.toThrow(NotFoundError);
      expect((await svc().get(a, target.id)).status).toBe("ACTIVE");
    });

    it("id que não é UUID vira 'não encontrado'", async () => {
      await expect(svc().get(a, "1 or 1=1")).rejects.toThrow(NotFoundError);
    });

    it("MEMBER lê, mas não cria, edita nem desativa", async () => {
      const target = await svc().create(a, { ...entity.valid, name: "somente leitura" });
      expect((await svc().list(memberOfA)).map((r) => r.id)).toContain(target.id);
      expect((await svc().get(memberOfA, target.id)).id).toBe(target.id);

      await expect(svc().create(memberOfA, entity.valid)).rejects.toThrow(ForbiddenError);
      await expect(svc().update(memberOfA, target.id, entity.valid)).rejects.toThrow(
        ForbiddenError,
      );
      await expect(svc().setStatus(memberOfA, target.id, "INACTIVE")).rejects.toThrow(
        ForbiddenError,
      );
    });

    it("ADMIN de outra organização não alcança os registros desta", async () => {
      const target = await svc().create(a, { ...entity.valid, name: "só da A" });
      await expect(svc().update(adminOfB, target.id, entity.valid)).rejects.toThrow(NotFoundError);
      expect((await svc().list(adminOfB)).map((r) => r.id)).not.toContain(target.id);
    });

    it("desativar tira da lista padrão e reativar devolve; nada é apagado", async () => {
      const target = await svc().create(a, { ...entity.valid, name: "ciclo de vida" });
      await svc().setStatus(a, target.id, "INACTIVE");

      expect((await svc().list(a)).map((r) => r.id)).not.toContain(target.id);
      expect((await svc().list(a, "INACTIVE")).map((r) => r.id)).toContain(target.id);
      expect((await svc().list(a, "ALL")).map((r) => r.id)).toContain(target.id);

      await svc().setStatus(a, target.id, "ACTIVE");
      expect((await svc().list(a)).map((r) => r.id)).toContain(target.id);
    });

    it("entrada inválida vira ValidationError sem gravar", async () => {
      const before = (await svc().list(a, "ALL")).length;
      await expect(svc().create(a, { ...entity.valid, name: "   " })).rejects.toThrow(
        ValidationError,
      );
      await expect(svc().create(a, null)).rejects.toThrow(ValidationError);
      expect((await svc().list(a, "ALL")).length).toBe(before);
    });

    describe("RLS direto no banco (sem passar pelos serviços)", () => {
      const parsed = () => ({ ...entity.valid });

      it("MEMBER não insere", async () => {
        await expect(
          withTenant(memberOfA.user.id, (tx) =>
            entity
              .delegate(tx)
              .create({ data: { ...parsed(), organizationId: a.organization.id } }),
          ),
        ).rejects.toThrow();
      });

      it("ADMIN de uma organização não insere na outra", async () => {
        await expect(
          withTenant(adminOfB.user.id, (tx) =>
            entity
              .delegate(tx)
              .create({ data: { ...parsed(), organizationId: a.organization.id } }),
          ),
        ).rejects.toThrow();
      });

      it("ninguém move registro para outra organização nem apaga", async () => {
        const target = await svc().create(a, { ...entity.valid, name: "imóvel" });
        await expect(
          withTenant(a.user.id, (tx) =>
            tx.$executeRawUnsafe(
              `update public.${entity.table} set organization_id = $1::uuid where id = $2::uuid`,
              b.organization.id,
              target.id,
            ),
          ),
        ).rejects.toThrow(/permission denied/i);
        await expect(
          withTenant(a.user.id, (tx) =>
            tx.$executeRawUnsafe(
              `delete from public.${entity.table} where id = $1::uuid`,
              target.id,
            ),
          ),
        ).rejects.toThrow(/permission denied/i);
        expect((await svc().get(a, target.id)).id).toBe(target.id);
      });

      it("sem identidade e como anon nada é acessível", async () => {
        const rows = await getDb().$transaction(async (tx) => {
          await tx.$executeRawUnsafe("set local role authenticated");
          return tx.$queryRawUnsafe(`select id from public.${entity.table}`);
        });
        expect(rows).toEqual([]);
        await expect(
          getDb().$transaction(async (tx) => {
            await tx.$executeRawUnsafe("set local role anon");
            return tx.$queryRawUnsafe(`select id from public.${entity.table}`);
          }),
        ).rejects.toThrow(/permission denied/i);
      });
    });

    describe("integridade no banco (CHECK), mesmo contornando a validação", () => {
      it.each(entity.rejectedByDatabase.map((override) => [JSON.stringify(override), override]))(
        "recusa %s",
        async (_label, override) => {
          await expect(
            entity.delegate(getDb()).create({
              data: {
                ...entity.valid,
                ...(override as Record<string, unknown>),
                organizationId: a.organization.id,
              },
            }),
          ).rejects.toThrow(/check constraint|violates/i);
        },
      );
    });
  });

  describe("exatidão decimal e custo por grama", () => {
    it("preserva os valores como texto, sem erro de ponto flutuante", async () => {
      const material = (await services.materialService.create(a, {
        name: "PLA exato",
        type: "PLA",
        purchasePrice: "89.90",
        netWeight: "1",
        weightUnit: "KG",
        wasteRatePct: "5",
      })) as {
        purchasePrice: string;
        netWeight: string;
        wasteRatePct: string;
        costPerGram: string;
      };

      expect(material.purchasePrice).toBe("89.90");
      expect(material.netWeight).toBe("1.000");
      expect(material.wasteRatePct).toBe("5.00");
      expect(material.costPerGram).toBe("0.089900");
    });

    it("custo por grama considera a unidade (g vs kg)", async () => {
      const grams = (await services.materialService.create(a, {
        name: "PETG 500g",
        type: "PETG",
        purchasePrice: "50",
        netWeight: "500",
        weightUnit: "G",
      })) as { costPerGram: string };
      expect(grams.costPerGram).toBe("0.100000");
    });

    it("valores decimais passam intactos pelo banco (NUMERIC)", async () => {
      const item = (await services.extraItemService.create(a, {
        name: "Ímã",
        category: "MAGNET",
        unitPrice: "0.1234",
      })) as { unitPrice: string };
      expect(item.unitPrice).toBe("0.1234");
    });
  });

  describe("campos opcionais", () => {
    it("limpar um campo opcional na edição grava null", async () => {
      const printer = (await services.printerService.create(a, {
        ...ENTITIES[0]!.valid,
        name: "com fabricante",
      })) as { id: string; manufacturer: string | null };
      expect(printer.manufacturer).toBe("Creality");
      const cleared = (await services.printerService.update(a, printer.id, {
        ...ENTITIES[0]!.valid,
        name: "com fabricante",
        manufacturer: "",
      })) as { manufacturer: string | null };
      expect(cleared.manufacturer).toBeNull();
    });
  });
});
