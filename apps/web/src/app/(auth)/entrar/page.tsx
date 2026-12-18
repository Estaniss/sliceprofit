import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/components/login-form";
import { safeRedirectPath } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erro?: string }>;
}) {
  const { next, erro } = await searchParams;
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Entrar</h1>
      <p className="mb-5 text-sm text-muted-foreground">Acesse sua conta para continuar.</p>
      <LoginForm
        next={safeRedirectPath(next)}
        initialError={
          erro === "link_invalido" ? "Link inválido ou expirado. Solicite um novo." : undefined
        }
      />
    </>
  );
}
