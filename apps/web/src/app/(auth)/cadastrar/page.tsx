import type { Metadata } from "next";
import { SignUpForm } from "@/features/auth/components/sign-up-form";

export const metadata: Metadata = { title: "Criar conta" };

export default function SignUpPage() {
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Criar conta</h1>
      <p className="mb-5 text-sm text-muted-foreground">
        Crie sua conta e sua organização para começar a precificar.
      </p>
      <SignUpForm />
    </>
  );
}
