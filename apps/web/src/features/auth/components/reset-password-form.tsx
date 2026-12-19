"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updatePasswordAction } from "@/server/actions/auth";
import { resetPasswordSchema, type ResetPasswordInput } from "../schemas";
import { Field, applyServerFieldErrors, fieldA11y, firstError } from "@/components/form-field";

export function ResetPasswordForm() {
  const [serverError, setServerError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  const { errors } = form.formState;
  const passwordError = firstError(errors, "password");
  const confirmError = firstError(errors, "confirmPassword");

  const onSubmit = form.handleSubmit((values) => {
    setServerError(undefined);
    startTransition(async () => {
      const result = await updatePasswordAction(values);
      if (result && !result.ok) {
        setServerError(result.error);
        applyServerFieldErrors(form.setError, result.fieldErrors);
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {serverError ? <Alert>{serverError}</Alert> : null}
      <Field id="password" label="Nova senha (8 a 72 caracteres)" error={passwordError}>
        <Input
          type="password"
          autoComplete="new-password"
          {...fieldA11y("password", passwordError)}
          {...form.register("password")}
        />
      </Field>
      <Field id="confirmPassword" label="Confirmar nova senha" error={confirmError}>
        <Input
          type="password"
          autoComplete="new-password"
          {...fieldA11y("confirmPassword", confirmError)}
          {...form.register("confirmPassword")}
        />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Salvando…" : "Salvar nova senha"}
      </Button>
    </form>
  );
}
