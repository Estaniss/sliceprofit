import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Recuperar senha</h1>
      <p className="mb-5 text-sm text-muted-foreground">
        Informe seu e-mail e enviaremos um link para criar uma nova senha.
      </p>
      <ForgotPasswordForm />
    </>
  );
}
