"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { ROUTES, safeRedirectPath } from "@/lib/auth/routes";
import { getSupabaseEnv } from "@/lib/env/supabase";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signUpSchema,
} from "@/features/auth/schemas";
import type { ActionResult } from "@/features/auth/types";
import { authErrorMessage } from "@/server/auth/errors";
import { getAuthenticatedUser } from "@/server/auth/session";
import { createSupabaseServerClient } from "@/server/supabase/server";

// As actions recebem `unknown`: qualquer cliente pode chamá-las com qualquer corpo.

function invalid(error: z.ZodError): ActionResult {
  return { ok: false, fieldErrors: z.flattenError(error).fieldErrors };
}

function callbackUrl(next: string): string {
  const { NEXT_PUBLIC_APP_URL } = getSupabaseEnv();
  return `${NEXT_PUBLIC_APP_URL}${ROUTES.authCallback}?next=${encodeURIComponent(next)}`;
}

export async function signInAction(input: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return { ok: false, error: authErrorMessage(error) };

  redirect(safeRedirectPath(parsed.data.next));
}

export async function signUpAction(input: unknown): Promise<ActionResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { name: parsed.data.name, organization_name: parsed.data.organizationName },
      emailRedirectTo: callbackUrl(ROUTES.app),
    },
  });

  // E-mail já cadastrado: mesma resposta de um cadastro novo, para não revelar quem tem conta.
  if (error && error.code !== "user_already_exists") {
    return { ok: false, error: authErrorMessage(error) };
  }
  if (data?.session) redirect(ROUTES.app);
  return { ok: true, nextStep: "confirm_email" };
}

export async function requestPasswordResetAction(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: callbackUrl(ROUTES.resetPassword),
  });
  // Resposta sempre igual (não revela se o e-mail existe). Registra só o código, nunca o e-mail.
  if (error) console.error("[auth] resetPasswordForEmail falhou:", error.code ?? error.name);
  return { ok: true };
}

export async function updatePasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, error: "Sessão expirada. Solicite um novo link de recuperação." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: authErrorMessage(error) };

  redirect(ROUTES.app);
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(ROUTES.login);
}
