"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROUTES } from "@/lib/auth/routes";
import { signUpAction } from "@/server/actions/auth";
import { signUpSchema, type SignUpInput } from "../schemas";
import { Field, applyServerFieldErrors, fieldA11y, firstError } from "@/components/form-field";

export function SignUpForm() {
  const [serverError, setServerError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const [pending, startTransition] = useTransition();
  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", organizationName: "", email: "", password: "", confirmPassword: "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    setServerError(undefined);
    startTransition(async () => {
      const result = await signUpAction(values);
      if (!result) return;
      if (result.ok) {
        setSentTo(values.email);
      } else {
        setServerError(result.error);
        applyServerFieldErrors(form.setError, result.fieldErrors);
      }
    });
  });

  if (sentTo) {
    return (
      <div className="grid gap-4">
        <Alert variant="success">
          Enviamos um link de confirmação para <strong>{sentTo}</strong>. Abra o e-mail para ativar
          sua conta e depois entre. Se não chegar, verifique o spam.
        </Alert>
        <Link
          href={ROUTES.login}
          className="text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Ir para o login
        </Link>
      </div>
    );
  }

  const e = {
    name: firstError(errors, "name"),
    organizationName: firstError(errors, "organizationName"),
    email: firstError(errors, "email"),
    password: firstError(errors, "password"),
    confirmPassword: firstError(errors, "confirmPassword"),
  };

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {serverError ? <Alert>{serverError}</Alert> : null}
      <Field id="name" label="Seu nome" error={e.name}>
        <Input autoComplete="name" {...fieldA11y("name", e.name)} {...form.register("name")} />
      </Field>
      <Field id="organizationName" label="Nome da sua organização" error={e.organizationName}>
        <Input
          autoComplete="organization"
          placeholder="Ex.: Oficina 3D do João"
          {...fieldA11y("organizationName", e.organizationName)}
          {...form.register("organizationName")}
        />
      </Field>
      <Field id="email" label="E-mail" error={e.email}>
        <Input
          type="email"
          autoComplete="email"
          {...fieldA11y("email", e.email)}
          {...form.register("email")}
        />
      </Field>
      <Field id="password" label="Senha (8 a 72 caracteres)" error={e.password}>
        <Input
          type="password"
          autoComplete="new-password"
          {...fieldA11y("password", e.password)}
          {...form.register("password")}
        />
      </Field>
      <Field id="confirmPassword" label="Confirmar senha" error={e.confirmPassword}>
        <Input
          type="password"
          autoComplete="new-password"
          {...fieldA11y("confirmPassword", e.confirmPassword)}
          {...form.register("confirmPassword")}
        />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Criando conta…" : "Criar conta"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Já tem conta?{" "}
        <Link href={ROUTES.login} className="underline underline-offset-4 hover:text-foreground">
          Entrar
        </Link>
      </p>
    </form>
  );
}
