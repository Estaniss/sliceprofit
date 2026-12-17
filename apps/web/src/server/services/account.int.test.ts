// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as ClientModule from "@/server/db/client";
import { integration, newIdentity, useTestDatabase } from "@/test/db";
import type * as AccountModule from "./account";

describe.skipIf(integration === "skip")("provisionamento de conta", () => {
  let getDb: typeof ClientModule.getDb;
  let getOrCreateAccount: typeof AccountModule.getOrCreateAccount;

  beforeAll(async () => {
    useTestDatabase();
    ({ getDb } = await import("@/server/db/client"));
    ({ getOrCreateAccount } = await import("./account"));
  });

  afterAll(async () => {
    await getDb().$disconnect();
  });

  it("cria usuário, organização e vínculo OWNER na primeira vez", async () => {
    const id = newIdentity("dora");
    const ctx = await getOrCreateAccount({
      userId: id.userId,
      email: id.email,
      metadata: { name: "  Dora Silva ", organization_name: "Oficina 3D da Dora" },
    });
    expect(ctx.role).toBe("OWNER");
    expect(ctx.user).toEqual({ id: id.userId, email: id.email, name: "Dora Silva" });
    expect(ctx.organization.name).toBe("Oficina 3D da Dora");
  });

  it("é idempotente e seguro sob concorrência: uma única organização", async () => {
    const id = newIdentity("edu");
    const results = await Promise.all(
      Array.from({ length: 8 }, () => getOrCreateAccount({ userId: id.userId, email: id.email })),
    );
    expect(new Set(results.map((r) => r.organization.id)).size).toBe(1);
    const memberships = await getDb().organizationMember.count({ where: { userId: id.userId } });
    expect(memberships).toBe(1);
  });

  it("usa padrões quando o metadata é inválido ou ausente", async () => {
    const id = newIdentity("fabi");
    const ctx = await getOrCreateAccount({
      userId: id.userId,
      email: id.email.toUpperCase(),
      metadata: { name: "x".repeat(500), organization_name: 42 },
    });
    expect(ctx.organization.name).toBe("Minha organização");
    expect(ctx.user.name).toBe(id.email.split("@")[0]!.toUpperCase());
    expect(ctx.user.email).toBe(id.email.toLowerCase());
  });
});
