// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { integration, newIdentity, useTestDatabase } from "@/test/db";
import type * as ClientModule from "./client";
import type * as TenantModule from "./tenant";

describe.skipIf(integration === "skip")("isolamento entre organizações (RLS)", () => {
  type Acct = { userId: string; orgId: string };
  let getDb: typeof ClientModule.getDb;
  let withTenant: typeof TenantModule.withTenant;
  let a: Acct;
  let b: Acct;
  let memberOfA: string;

  async function createAccount(label: string): Promise<Acct> {
    const { provisionAccount, findAccountContext } = await import("@/server/repositories/account");
    const id = newIdentity(label);
    await provisionAccount({
      userId: id.userId,
      email: id.email,
      name: id.name,
      organizationName: `Org ${label}`,
    });
    const ctx = await findAccountContext(id.userId);
    return { userId: id.userId, orgId: ctx!.organization.id };
  }

  beforeAll(async () => {
    useTestDatabase();
    ({ getDb } = await import("./client"));
    ({ withTenant } = await import("./tenant"));
    a = await createAccount("alice");
    b = await createAccount("bruno");

    // MEMBER na organização A, criado com acesso privilegiado.
    const id = newIdentity("carla");
    memberOfA = id.userId;
    await getDb().user.create({ data: { id: id.userId, email: id.email, name: "carla" } });
    await getDb().organizationMember.create({
      data: { organizationId: a.orgId, userId: memberOfA, role: "MEMBER" },
    });
  });

  afterAll(async () => {
    await getDb().$disconnect();
  });

  it("cada usuário enxerga apenas a própria organização", async () => {
    const orgsA = await withTenant(a.userId, (tx) => tx.organization.findMany());
    const orgsB = await withTenant(b.userId, (tx) => tx.organization.findMany());
    expect(orgsA.map((o) => o.id)).toEqual([a.orgId]);
    expect(orgsB.map((o) => o.id)).toEqual([b.orgId]);
  });

  it("não lê a organização de outro nem por id", async () => {
    const stolen = await withTenant(a.userId, (tx) =>
      tx.organization.findUnique({ where: { id: b.orgId } }),
    );
    expect(stolen).toBeNull();
  });

  it("não enxerga membros nem perfis de outra organização", async () => {
    const members = await withTenant(b.userId, (tx) => tx.organizationMember.findMany());
    expect(members.map((m) => m.userId)).toEqual([b.userId]);

    const users = await withTenant(b.userId, (tx) => tx.user.findMany());
    expect(users.map((u) => u.id)).toEqual([b.userId]);
  });

  it("enxerga os colegas da própria organização", async () => {
    const users = await withTenant(a.userId, (tx) => tx.user.findMany());
    expect(users.map((u) => u.id).sort()).toEqual([a.userId, memberOfA].sort());
  });

  it("não altera organização de outro (0 linhas afetadas)", async () => {
    const result = await withTenant(a.userId, (tx) =>
      tx.organization.updateMany({ where: { id: b.orgId }, data: { name: "invadida" } }),
    );
    expect(result.count).toBe(0);
    const still = await getDb().organization.findUnique({ where: { id: b.orgId } });
    expect(still?.name).toBe("Org bruno");
  });

  it("OWNER renomeia a própria organização; MEMBER não", async () => {
    const asOwner = await withTenant(a.userId, (tx) =>
      tx.organization.updateMany({ where: { id: a.orgId }, data: { name: "Oficina da Alice" } }),
    );
    expect(asOwner.count).toBe(1);

    const asMember = await withTenant(memberOfA, (tx) =>
      tx.organization.updateMany({ where: { id: a.orgId }, data: { name: "tomada" } }),
    );
    expect(asMember.count).toBe(0);
    const current = await getDb().organization.findUnique({ where: { id: a.orgId } });
    expect(current?.name).toBe("Oficina da Alice");
  });

  it("usuário autenticado não cria nem remove organizações/vínculos", async () => {
    await expect(
      withTenant(a.userId, (tx) => tx.organization.create({ data: { name: "clandestina" } })),
    ).rejects.toThrow();
    await expect(
      withTenant(a.userId, (tx) =>
        tx.organizationMember.create({
          data: { organizationId: b.orgId, userId: a.userId, role: "OWNER" },
        }),
      ),
    ).rejects.toThrow();
    await expect(
      withTenant(a.userId, (tx) => tx.organization.deleteMany({ where: { id: a.orgId } })),
    ).rejects.toThrow();
  });

  it("sem identidade (sem claims) nada é visível", async () => {
    const rows = await getDb().$transaction(async (tx) => {
      await tx.$executeRawUnsafe("set local role authenticated");
      return tx.organization.findMany();
    });
    expect(rows).toEqual([]);
  });

  it("a role anon não tem acesso algum", async () => {
    await expect(
      getDb().$transaction(async (tx) => {
        await tx.$executeRawUnsafe("set local role anon");
        return tx.organization.findMany();
      }),
    ).rejects.toThrow(/permission denied/i);
  });

  it("rejeita userId que não seja UUID", async () => {
    await expect(withTenant("' or 1=1 --", (tx) => tx.organization.findMany())).rejects.toThrow();
  });
});
