// @vitest-environment node
import type * as ReactModule from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
const getOrCreateAccount = vi.fn();

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactModule>();
  return { ...actual, cache: <T>(fn: T) => fn };
});
vi.mock("@/server/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { getUser } }),
}));
vi.mock("@/server/services/account", () => ({
  getOrCreateAccount: (...a: unknown[]) => getOrCreateAccount(...a),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

import { requireAccount } from "./session";

beforeEach(() => vi.clearAllMocks());

describe("requireAccount", () => {
  it("sem usuário redireciona ao login", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(requireAccount()).rejects.toThrow("NEXT_REDIRECT:/entrar");
    expect(getOrCreateAccount).not.toHaveBeenCalled();
  });

  it("token inválido (erro do Supabase) redireciona ao login", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { code: "bad_jwt" } });
    await expect(requireAccount()).rejects.toThrow("NEXT_REDIRECT:/entrar");
  });

  it("monta o contexto a partir da identidade validada pelo Supabase", async () => {
    getUser.mockResolvedValue({
      data: { user: { id: "u-1", email: "ana@x.co", user_metadata: { name: "Ana" } } },
      error: null,
    });
    getOrCreateAccount.mockResolvedValue({ role: "OWNER" });
    await requireAccount();
    expect(getOrCreateAccount).toHaveBeenCalledWith({
      userId: "u-1",
      email: "ana@x.co",
      metadata: { name: "Ana" },
    });
  });
});
