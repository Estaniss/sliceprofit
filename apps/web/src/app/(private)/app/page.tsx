import type { Metadata } from "next";
import { requireAccount } from "@/server/auth/session";

export const metadata: Metadata = { title: "Início" };

export default async function AppHomePage() {
  // Cada página privada confirma a sessão por conta própria; o layout não re-executa a cada navegação.
  const account = await requireAccount();

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-xl font-semibold">Olá, {account.user.name}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Organização: {account.organization.name}. As funcionalidades de precificação chegam nas
        próximas fases.
      </p>
    </main>
  );
}
