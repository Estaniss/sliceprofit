import type { NextRequest } from "next/server";
import { updateSession } from "@/server/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Tudo, exceto arquivos estáticos do Next, imagens otimizadas, ícones e a marca.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|brand/|api/health).*)"],
};
