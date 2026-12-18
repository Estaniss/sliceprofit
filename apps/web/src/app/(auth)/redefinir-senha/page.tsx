import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { ROUTES } from "@/lib/auth/routes";
import { getAuthenticatedUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Redefinir senha" };

export default async function ResetPasswordPage() {
  // Só chega aqui quem abriu o link do e-mail (sessão de recuperação); confirma no servidor.
  if (!(await getAuthenticatedUser())) redirect(ROUTES.forgotPassword);

  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Nova senha</h1>
      <p className="mb-5 text-sm text-muted-foreground">Escolha uma nova senha para sua conta.</p>
      <ResetPasswordForm />
    </>
  );
}
