export const ROUTES = {
  home: "/",
  login: "/entrar",
  signUp: "/cadastrar",
  forgotPassword: "/recuperar-senha",
  resetPassword: "/redefinir-senha",
  app: "/app",
  calculator: "/app/precificar",
  printers: "/app/impressoras",
  materials: "/app/materiais",
  extras: "/app/extras",
  operations: "/app/operacoes",
  profiles: "/app/perfis",
  overhead: "/app/despesas",
  authCallback: "/auth/callback",
} as const;

const GUEST_ONLY = new Set<string>([ROUTES.login, ROUTES.signUp, ROUTES.forgotPassword]);

function isPrivate(pathname: string) {
  return pathname === ROUTES.app || pathname.startsWith(`${ROUTES.app}/`);
}

/**
 * Decide o redirecionamento "otimista" do proxy a partir do estado de login. A verificação que
 * vale é feita no servidor (requireAccount); isto só poupa uma ida à página.
 */
export function resolveAuthRedirect(pathname: string, isAuthenticated: boolean): string | null {
  if (!isAuthenticated) {
    if (isPrivate(pathname)) return `${ROUTES.login}?next=${encodeURIComponent(pathname)}`;
    if (pathname === ROUTES.resetPassword) return ROUTES.forgotPassword;
    return null;
  }
  if (GUEST_ONLY.has(pathname)) return ROUTES.app;
  return null;
}

/**
 * Aceita apenas caminhos relativos internos. Bloqueia URLs absolutas, "//host", "/\host" e
 * esquemas, evitando open redirect via parâmetro `next`.
 */
export function safeRedirectPath(value: unknown, fallback: string = ROUTES.app): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 2048) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}
