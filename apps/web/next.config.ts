import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// CSP será definida na Fase 2, junto com a autenticação (depende de nonces e do domínio do Supabase).
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // O motor é TypeScript puro do monorepo, consumido pelo código-fonte.
  transpilePackages: ["@sliceprofit/pricing-engine"],
  poweredByHeader: false,
  // Raiz do monorepo, para o rastreamento de arquivos do build.
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
