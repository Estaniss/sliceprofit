import { NextResponse, type NextRequest } from "next/server";
import { ROUTES, safeRedirectPath } from "@/lib/auth/routes";
import { getSupabaseEnv } from "@/lib/env/supabase";
import { createSupabaseServerClient } from "@/server/supabase/server";

/**
 * Destino dos links enviados por e-mail (confirmação de cadastro e recuperação de senha):
 * troca o `code` (PKCE) por uma sessão e segue para `next`, sempre um caminho interno.
 */
export async function GET(request: NextRequest) {
  const { NEXT_PUBLIC_APP_URL } = getSupabaseEnv();
  const code = request.nextUrl.searchParams.get("code");
  const next = safeRedirectPath(request.nextUrl.searchParams.get("next"));

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, NEXT_PUBLIC_APP_URL));
  }
  return NextResponse.redirect(new URL(`${ROUTES.login}?erro=link_invalido`, NEXT_PUBLIC_APP_URL));
}
