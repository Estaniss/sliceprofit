import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/env/supabase";
import { resolveAuthRedirect } from "@/lib/auth/routes";

/**
 * Renova a sessão do Supabase (cookies) e aplica o redirecionamento otimista de rotas.
 * A identidade é lida de claims com assinatura verificada (getClaims), nunca de getSession().
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const env = getSupabaseEnv();
  let response = NextResponse.next({ request });
  let cacheHeaders: Record<string, string> = {};
  let refreshedCookies: { name: string; value: string; options: Record<string, unknown> }[] = [];

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          cacheHeaders = headers;
          refreshedCookies = cookiesToSet;
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(data?.claims?.sub);

  const target = resolveAuthRedirect(request.nextUrl.pathname, isAuthenticated);
  if (!target) return response;

  const redirect = NextResponse.redirect(new URL(target, request.url));
  // Preserva a sessão renovada e os cabeçalhos anti-cache (evita servir sessão a outro usuário).
  for (const { name, value, options } of refreshedCookies)
    redirect.cookies.set(name, value, options);
  for (const [key, value] of Object.entries(cacheHeaders)) redirect.headers.set(key, value);
  return redirect;
}
