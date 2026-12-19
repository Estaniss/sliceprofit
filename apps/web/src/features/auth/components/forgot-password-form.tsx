"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROUTES } from "@/lib/auth/routes";
import { requestPasswordResetAction } from "@/server/actions/auth";
import { forgotPasswordSchema, type ForgotPasswordInput } from "../schemas";
import { Field, applyServerFieldErrors, fieldA11y, firstError } from "@/components/form-field";

export function ForgotPasswordForm() {
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const emailError = firstError(form.formState.errors, "email");

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await requestPasswordResetAction(values);
      if (result.ok) setDone(true);
      else applyServerFieldErrors(form.setError, result.fieldErrors);
    });
  });

  return (
    <div className="grid gap-4">
      {done ? (
        <Alert variant="success">
          Se esse e-mail estiver cadastrado, você receberá em instantes um link para redefinir a
          senha.
        </Alert>
      ) : (
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <Field id="email" label="E-mail" error={emailError}>
            <Input
              type="email"
              autoComplete="email"
              {...fieldA11y("email", emailError)}
              {...form.register("email")}
            />
          </Field>
          <Button type="submit" disabled={pending}>
            {pending ? "Enviando…" : "Enviar link"}
          </Button>
        </form>
      )}
      <Link
        href={ROUTES.login}
        className="text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        Voltar ao login
      </Link>
    </div>
  );
}
