// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { toPayload } from "@/lib/forms/ptbr";
import type { AccountContext } from "@/server/repositories/account";
import { addTestMember, createTestAccount, integration, useTestDatabase } from "@/test/db";
import type * as ClientModule from "@/server/db/client";

let current: AccountContext;
const revalidatePath = vi.fn();

vi.mock("@/server/auth/session", () => ({ requireAccount: async () => current }));
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

import { createExtraItemAction } from "./extras";
import { createLaborOperationAction } from "./operations";
import { createOverheadExpenseAction, setOverheadExpenseStatusAction } from "./overhead";
import { createPricingProfileAction } from "./profiles";

const profileSpec = {
  decimals: ["profitMarginPct", "laborHourlyRate", "energyTariffKwh", "productiveHoursPerMonth"],
  defaultedDecimals: [
    "failureRatePct",
    "taxPct",
    "marketplaceFeePct",
    "paymentFeePct",
    "fixedFeePerTransaction",
  ],
} as const;
const profileTyped = {
  name: "Venda direta",
  profitMarginPct: "40",
  failureRatePct: "",
  laborHourlyRate: "30,00",
  energyTariffKwh: "0,95",
  productiveHoursPerMonth: "160",
  taxPct: "6",
  marketplaceFeePct: "",
  paymentFeePct: "",
  fixedFeePerTransaction: "",
};
const operationSpec = { optionalDecimals: ["defaultMinutes", "fixedPrice"] } as const;

describe.skipIf(integration === "skip")(
  "Server Actions: extras, operações, perfis e despesas (com o banco)",
  () => {
    let getDb: typeof ClientModule.getDb;
    let a: AccountContext;
    let b: AccountContext;
    let memberOfA: AccountContext;

    beforeAll(async () => {
      useTestDatabase();
      ({ getDb } = await import("@/server/db/client"));
      a = await createTestAccount("alice");
      b = await createTestAccount("bruno");
      memberOfA = await addTestMember(a.organization.id, "MEMBER", "carla");
    });

    afterAll(async () => {
      await getDb().$disconnect();
    });

    beforeEach(() => {
      current = a;
      revalidatePath.mockClear();
    });

    it("item extra: preço com 4 casas gravado com exatidão", async () => {
      const { payload } = toPayload(
        { name: "Parafuso M3", category: "SCREW", unitLabel: "un", unitPrice: "0,1234" },
        { decimals: ["unitPrice"] },
      );
      await expect(createExtraItemAction(payload)).rejects.toThrow("NEXT_REDIRECT:/app/extras");
      const saved = await getDb().extraItem.findFirstOrThrow({
        where: { organizationId: a.organization.id, name: "Parafuso M3" },
      });
      expect(saved.unitPrice.toFixed(4)).toBe("0.1234");
      expect(saved.category).toBe("SCREW");
    });

    it("operação por tempo e por valor fixo gravam o campo certo e anulam o outro", async () => {
      const time = toPayload(
        {
          name: "Lixar",
          kind: "SANDING",
          billingType: "TIME",
          defaultMinutes: "15",
          fixedPrice: "",
        },
        operationSpec,
      ).payload;
      await expect(createLaborOperationAction(time)).rejects.toThrow(
        "NEXT_REDIRECT:/app/operacoes",
      );
      const fixed = toPayload(
        {
          name: "Embalar",
          kind: "PACKAGING",
          billingType: "FIXED",
          defaultMinutes: "",
          fixedPrice: "5,00",
        },
        operationSpec,
      ).payload;
      await expect(createLaborOperationAction(fixed)).rejects.toThrow("NEXT_REDIRECT");

      const rows = await getDb().laborOperation.findMany({
        where: { organizationId: a.organization.id },
      });
      const lixar = rows.find((r) => r.name === "Lixar")!;
      const embalar = rows.find((r) => r.name === "Embalar")!;
      expect(lixar.defaultMinutes?.toFixed(2)).toBe("15.00");
      expect(lixar.fixedPrice).toBeNull();
      expect(embalar.fixedPrice?.toFixed(2)).toBe("5.00");
      expect(embalar.defaultMinutes).toBeNull();
    });

    it("operação com os dois valores (fora da interface) é recusada pelo servidor", async () => {
      const result = await createLaborOperationAction({
        name: "x",
        kind: "SANDING",
        billingType: "TIME",
        defaultMinutes: "15",
        fixedPrice: "5",
      });
      expect(result).toMatchObject({ ok: false, fieldErrors: { fixedPrice: expect.any(Array) } });
    });

    it("perfil: campos vazios valem 0 (nada presumido) e os valores ficam exatos", async () => {
      const { payload } = toPayload(profileTyped, profileSpec);
      await expect(createPricingProfileAction(payload)).rejects.toThrow(
        "NEXT_REDIRECT:/app/perfis",
      );
      const saved = await getDb().pricingProfile.findFirstOrThrow({
        where: { organizationId: a.organization.id, name: "Venda direta" },
      });
      expect(saved.profitMarginPct.toFixed(2)).toBe("40.00");
      expect(saved.taxPct.toFixed(2)).toBe("6.00");
      expect(saved.marketplaceFeePct.toFixed(2)).toBe("0.00");
      expect(saved.failureRatePct.toFixed(2)).toBe("0.00");
      expect(saved.fixedFeePerTransaction.toFixed(2)).toBe("0.00");
      expect(saved.energyTariffKwh.toFixed(4)).toBe("0.9500");
      expect(saved.productiveHoursPerMonth.toFixed(2)).toBe("160.00");
    });

    it("perfil com margem + impostos + taxas ≥ 100% volta como erro no campo da margem", async () => {
      const { payload } = toPayload(
        {
          ...profileTyped,
          name: "Impossível",
          profitMarginPct: "60",
          taxPct: "30",
          marketplaceFeePct: "5",
          paymentFeePct: "5",
        },
        profileSpec,
      );
      const result = await createPricingProfileAction(payload);
      expect(result).toMatchObject({
        ok: false,
        fieldErrors: { profitMarginPct: [expect.stringContaining("menos de 100%")] },
      });
      expect(await getDb().pricingProfile.count({ where: { name: "Impossível" } })).toBe(0);
    });

    it("MEMBER não cria perfil nem despesa", async () => {
      current = memberOfA;
      expect(
        await createPricingProfileAction(toPayload(profileTyped, profileSpec).payload),
      ).toEqual({ ok: false, error: "Você não tem permissão para esta ação." });
      expect(await createOverheadExpenseAction({ name: "x", monthlyAmount: "1" })).toMatchObject({
        ok: false,
      });
    });

    it("total das despesas: só as ativas, exato e isolado por organização", async () => {
      for (const [name, amount] of [
        ["Aluguel", "500,00"],
        ["Internet", "89,90"],
        ["Software", "120,10"],
      ] as const) {
        const { payload } = toPayload(
          { name, monthlyAmount: amount },
          { decimals: ["monthlyAmount"] },
        );
        await expect(createOverheadExpenseAction(payload)).rejects.toThrow(
          "NEXT_REDIRECT:/app/despesas",
        );
      }
      const { getMonthlyOverheadTotal } = await import("@/server/services/catalog");
      expect(await getMonthlyOverheadTotal(a)).toBe("710.00");

      const software = await getDb().overheadExpense.findFirstOrThrow({
        where: { organizationId: a.organization.id, name: "Software" },
      });
      expect(await setOverheadExpenseStatusAction(software.id, "INACTIVE")).toEqual({ ok: true });
      expect(await getMonthlyOverheadTotal(a)).toBe("589.90");

      // membro lê o mesmo total; a outra organização não é afetada
      expect(await getMonthlyOverheadTotal(memberOfA)).toBe("589.90");
      expect(await getMonthlyOverheadTotal(b)).toBe("0.00");
      await setOverheadExpenseStatusAction(software.id, "ACTIVE");
      expect(await getMonthlyOverheadTotal(a)).toBe("710.00");
    });
  },
);
