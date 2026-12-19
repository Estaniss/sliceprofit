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

import { createMaterialAction, setMaterialStatusAction, updateMaterialAction } from "./materials";
import { createPrinterAction, setPrinterStatusAction, updatePrinterAction } from "./printers";

// O que o formulário de impressora tem digitado (tudo texto, em pt-BR).
const printerTyped = {
  name: "Ender 3",
  manufacturer: "",
  model: "",
  technology: "FDM",
  purchasePrice: "1.800,50",
  lifespanHours: "5000",
  averagePowerWatts: "150",
  maintenanceCost: "",
  maintenanceIntervalHours: "",
};
const printerSpec = {
  decimals: ["purchasePrice", "averagePowerWatts"],
  defaultedDecimals: ["maintenanceCost"],
  ints: ["lifespanHours"],
  optionalInts: ["maintenanceIntervalHours"],
} as const;

const materialTyped = {
  name: "PLA Branco",
  manufacturer: "",
  type: "PLA",
  color: "",
  purchasePrice: "89,90",
  netWeight: "1",
  weightUnit: "KG",
  density: "",
  wasteRatePct: "",
};
const materialSpec = {
  decimals: ["purchasePrice", "netWeight"],
  optionalDecimals: ["density"],
  defaultedDecimals: ["wasteRatePct"],
} as const;

describe.skipIf(integration === "skip")(
  "Server Actions de cadastros (ponta a ponta com o banco)",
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

    it("impressora: o que o formulário envia é aceito, gravado com exatidão e a lista é revalidada", async () => {
      const { payload, errors } = toPayload(printerTyped, printerSpec);
      expect(errors).toEqual({});

      await expect(createPrinterAction(payload)).rejects.toThrow("NEXT_REDIRECT:/app/impressoras");
      expect(revalidatePath).toHaveBeenCalledWith("/app/impressoras");

      const saved = await getDb().printer.findFirstOrThrow({
        where: { organizationId: a.organization.id, name: "Ender 3" },
      });
      expect(saved.purchasePrice.toFixed(2)).toBe("1800.50");
      expect(saved.averagePowerWatts.toFixed(2)).toBe("150.00");
      expect(saved.maintenanceCost.toFixed(2)).toBe("0.00");
      expect(saved.manufacturer).toBeNull();
      expect(saved.maintenanceIntervalHours).toBeNull();
      expect(saved.status).toBe("ACTIVE");
    });

    it("material: 1 kg a R$ 89,90, desperdício vazio vale 0, densidade vazia vira null", async () => {
      const { payload } = toPayload(materialTyped, materialSpec);
      await expect(createMaterialAction(payload)).rejects.toThrow("NEXT_REDIRECT:/app/materiais");

      const saved = await getDb().material.findFirstOrThrow({
        where: { organizationId: a.organization.id, name: "PLA Branco" },
      });
      expect(saved.purchasePrice.toFixed(2)).toBe("89.90");
      expect(saved.netWeight.toFixed(3)).toBe("1.000");
      expect(saved.wasteRatePct.toFixed(2)).toBe("0.00");
      expect(saved.density).toBeNull();
    });

    it("edição pelo formulário (campos opcionais limpos) atualiza e redireciona", async () => {
      const { payload } = toPayload(
        { ...printerTyped, name: "Para editar", manufacturer: "Creality" },
        printerSpec,
      );
      await expect(createPrinterAction(payload)).rejects.toThrow("NEXT_REDIRECT");
      const created = await getDb().printer.findFirstOrThrow({
        where: { organizationId: a.organization.id, name: "Para editar" },
      });
      expect(created.manufacturer).toBe("Creality");

      const edited = toPayload(
        { ...printerTyped, name: "Editada", manufacturer: "", purchasePrice: "2.000,00" },
        printerSpec,
      );
      await expect(updatePrinterAction(created.id, edited.payload)).rejects.toThrow(
        "NEXT_REDIRECT:/app/impressoras",
      );
      const after = await getDb().printer.findUniqueOrThrow({ where: { id: created.id } });
      expect(after.name).toBe("Editada");
      expect(after.manufacturer).toBeNull();
      expect(after.purchasePrice.toFixed(2)).toBe("2000.00");
    });

    it("dados inválidos voltam como erros de campo e nada é gravado nem revalidado", async () => {
      const before = await getDb().printer.count({ where: { organizationId: a.organization.id } });
      const result = await createPrinterAction({
        ...toPayload(printerTyped, printerSpec).payload,
        name: "  ",
        averagePowerWatts: "0",
      });
      expect(result).toMatchObject({
        ok: false,
        fieldErrors: { name: expect.any(Array), averagePowerWatts: expect.any(Array) },
      });
      expect(await getDb().printer.count({ where: { organizationId: a.organization.id } })).toBe(
        before,
      );
      expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("MEMBER não cria, edita nem desativa (mensagem de permissão)", async () => {
      current = memberOfA;
      const create = await createPrinterAction(toPayload(printerTyped, printerSpec).payload);
      expect(create).toEqual({ ok: false, error: "Você não tem permissão para esta ação." });

      const target = await getDb().printer.findFirstOrThrow({
        where: { organizationId: a.organization.id },
      });
      expect(
        await updatePrinterAction(target.id, toPayload(printerTyped, printerSpec).payload),
      ).toMatchObject({ ok: false });
      expect(await setPrinterStatusAction(target.id, "INACTIVE")).toMatchObject({ ok: false });
      expect((await getDb().printer.findUniqueOrThrow({ where: { id: target.id } })).status).toBe(
        "ACTIVE",
      );
    });

    it("outra organização recebe 'não encontrado' ao editar ou desativar", async () => {
      const target = await getDb().printer.findFirstOrThrow({
        where: { organizationId: a.organization.id },
      });
      current = b;
      const payload = toPayload(printerTyped, printerSpec).payload;
      expect(await updatePrinterAction(target.id, payload)).toEqual({
        ok: false,
        error: "Registro não encontrado.",
      });
      expect(await setPrinterStatusAction(target.id, "INACTIVE")).toEqual({
        ok: false,
        error: "Registro não encontrado.",
      });
    });

    it("desativar e reativar: status válido revalida; inválido é recusado", async () => {
      const target = await getDb().material.findFirstOrThrow({
        where: { organizationId: a.organization.id },
      });
      expect(await setMaterialStatusAction(target.id, "INACTIVE")).toEqual({ ok: true });
      expect(revalidatePath).toHaveBeenCalledWith("/app/materiais");
      expect((await getDb().material.findUniqueOrThrow({ where: { id: target.id } })).status).toBe(
        "INACTIVE",
      );

      expect(await setMaterialStatusAction(target.id, "ACTIVE")).toEqual({ ok: true });
      expect(await setMaterialStatusAction(target.id, "DELETED")).toEqual({
        ok: false,
        error: "Status inválido.",
      });
      expect(await setMaterialStatusAction("não-é-uuid", "ACTIVE")).toEqual({
        ok: false,
        error: "Registro não encontrado.",
      });
    });

    it("atualizar material pelo formulário recalcula o custo por grama no servidor", async () => {
      const { payload } = toPayload(
        {
          ...materialTyped,
          name: "PETG 500g",
          type: "PETG",
          purchasePrice: "50",
          netWeight: "500",
          weightUnit: "G",
        },
        materialSpec,
      );
      await expect(createMaterialAction(payload)).rejects.toThrow("NEXT_REDIRECT");
      const { materialService } = await import("@/server/services/catalog");
      const list = await materialService.list(a);
      expect(list.find((m) => m.name === "PETG 500g")?.costPerGram).toBe("0.100000");
    });

    it("editar material pelo formulário grava os novos valores e o custo por grama acompanha", async () => {
      const created = toPayload(
        { ...materialTyped, name: "Para editar material" },
        materialSpec,
      ).payload;
      await expect(createMaterialAction(created)).rejects.toThrow("NEXT_REDIRECT");
      const row = await getDb().material.findFirstOrThrow({
        where: { organizationId: a.organization.id, name: "Para editar material" },
      });

      const edited = toPayload(
        {
          ...materialTyped,
          name: "Material editado",
          purchasePrice: "1.234,50",
          netWeight: "2,5",
          wasteRatePct: "7,5",
          density: "1,24",
        },
        materialSpec,
      ).payload;
      await expect(updateMaterialAction(row.id, edited)).rejects.toThrow(
        "NEXT_REDIRECT:/app/materiais",
      );

      const after = await getDb().material.findUniqueOrThrow({ where: { id: row.id } });
      expect(after.name).toBe("Material editado");
      expect(after.purchasePrice.toFixed(2)).toBe("1234.50");
      expect(after.netWeight.toFixed(3)).toBe("2.500");
      expect(after.wasteRatePct.toFixed(2)).toBe("7.50");
      expect(after.density?.toFixed(3)).toBe("1.240");

      const { materialService } = await import("@/server/services/catalog");
      const dto = (await materialService.list(a)).find((m) => m.id === row.id);
      // 1234,50 / (2,5 kg = 2500 g) = 0,4938 por grama
      expect(dto?.costPerGram).toBe("0.493800");
    });

    it("não aceita payload com a organização forjada (organizationId é ignorado)", async () => {
      const payload = {
        ...toPayload(printerTyped, printerSpec).payload,
        name: "forjada",
        organizationId: b.organization.id,
      };
      await expect(createPrinterAction(payload)).rejects.toThrow("NEXT_REDIRECT");
      expect(
        await getDb().printer.count({
          where: { organizationId: b.organization.id, name: "forjada" },
        }),
      ).toBe(0);
      expect(
        await getDb().printer.count({
          where: { organizationId: a.organization.id, name: "forjada" },
        }),
      ).toBe(1);
    });
  },
);
