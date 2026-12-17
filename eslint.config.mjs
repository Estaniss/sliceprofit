import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const infra = [
  "@prisma/*",
  "@supabase/*",
  "pg",
  "**/generated/prisma*",
  "**/server/db",
  "**/server/db/*",
  "**/server/repositories",
  "**/server/repositories/*",
];

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    "**/node_modules/**",
    "**/.next/**",
    "**/coverage/**",
    "**/playwright-report/**",
    "**/test-results/**",
    "apps/web/src/generated/**",
    "apps/web/next-env.d.ts",
  ]),
  {
    settings: { next: { rootDir: "apps/web" } },
    rules: {
      "@typescript-eslint/ban-ts-comment": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
    },
  },
  {
    // Fronteira: o motor de precificação é puro, sem UI nem infraestrutura.
    files: ["packages/pricing-engine/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["react", "react-dom", "react/*", "next", "next/*", ...infra, "@/*"],
              message: "O pricing-engine não pode depender de UI, framework ou infraestrutura.",
            },
          ],
        },
      ],
    },
  },
  {
    // Fronteira: interface e rotas não acessam banco/repositórios; passam por server/services e server/actions.
    files: ["apps/web/src/{app,components,features,lib}/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: infra,
              message: "Acesso a dados somente via src/server (services → repositories).",
            },
          ],
        },
      ],
    },
  },
]);
