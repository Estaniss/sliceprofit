"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROUTES } from "@/lib/auth/routes";
import { signInAction } from "@/server/actions/auth";
import { loginSchema, type LoginInput } from "../schemas";
import { Field, applyServerFieldErrors, fieldA11y, firstError } from "@/components/form-field";

export function LoginForm({ next, initialError }: { next?: string; initialError?: string }) {
  const [serverError, setServerError] = useState<string | undefined>(initialError);
  const [pending, startTransition] = useTransition();
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    setServerError(undefined);
    startTransition(async () => {
      const result = await signInAction({ ...values, next });
      if (result && !result.ok) {
        setServerError(result.error);
        applyServerFieldErrors(form.setError, result.fieldErrors);
      }
    });
  });

  const emailError = firstError(errors, "email");
  const passwordError = firstError(errors, "password");

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {serverError ? <Alert>{serverError}</Alert> : null}
      <Field id="email" label="E-mail" error={emailError}>
        <Input
          type="email"
          autoComplete="email"
          {...fieldA11y("email", emailError)}
          {...form.register("email")}
        />
      </Field>
      <Field id="password" label="Senha" error={passwordError}>
        <Input
          type="password"
          autoComplete="current-password"
          {...fieldA11y("password", passwordError)}
          {...form.register("password")}
        />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
      <div className="flex justify-between text-sm text-muted-foreground">
        <Link
          href={ROUTES.forgotPassword}
          className="underline-offset-4 hover:text-foreground hover:underline"
        >
          Esqueci a senha
        </Link>
        <Link
          href={ROUTES.signUp}
          className="underline-offset-4 hover:text-foreground hover:underline"
        >
          Criar conta
        </Link>
      </div>
    </form>
  );
}
