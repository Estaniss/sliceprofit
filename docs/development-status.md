# Status de desenvolvimento

**Fase atual:** 1 — Fundação (concluída, aguardando avaliação). **Próxima:** 2 — Autenticação e SaaS (não iniciada).

## Entregue

Monorepo pnpm; Next 16 (App Router) + React 19; TypeScript strict; Tailwind 4 com tokens da marca; shadcn/ui (config + Button); Prisma 7 configurado (sem modelos); validação de ambiente (Zod); pacote `pricing-engine` (esqueleto + versão); Vitest + Testing Library; Playwright (config + smoke); ESLint com fronteiras arquiteturais; Prettier; CI (GitHub Actions); cabeçalhos de segurança; `/api/health`.

## Arquivos relevantes

`package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.mjs`, `prisma/schema.prisma`, `prisma.config.ts`, `apps/web/{next.config.ts,vitest.config.ts,playwright.config.ts,components.json,.env.example}`, `apps/web/src/{app,components/ui,lib,server/db,test}`, `packages/pricing-engine/src/index.ts`, `.github/workflows/ci.yml`.

## Dependências

Runtime: next, react, react-dom, zod, @prisma/client, @prisma/adapter-pg, pg, server-only, geist, class-variance-authority, clsx, tailwind-merge, lucide-react (instalada, ainda sem uso na interface).
Dev: typescript, eslint, eslint-config-next, prettier(+tailwind plugin), prisma, dotenv, tailwindcss, @tailwindcss/postcss, postcss, vitest, vite, @vitejs/plugin-react, jsdom, @testing-library/react, @testing-library/jest-dom, @playwright/test, tipos.

## Validações executadas (ambiente sandbox, Node 22.23, pnpm 12.29)

| Verificação                                            | Resultado                                                                                         |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `pnpm install` / `prisma validate` / `prisma generate` | OK                                                                                                |
| `pnpm typecheck`                                       | OK (2 workspaces)                                                                                 |
| `pnpm lint`                                            | OK; teste negativo confirmou que as 2 regras de fronteira barram violações                        |
| `pnpm test`                                            | 10 testes passando (web 9, engine 1)                                                              |
| `pnpm build`                                           | OK (Next 16.5.2, Turbopack)                                                                       |
| `next start` + curl                                    | `/` 200 (título, `lang=pt-BR`, alt da logo), `/api/health` 200, cabeçalhos de segurança presentes |
| `pnpm format:check`                                    | OK                                                                                                |
| `pnpm audit --prod`                                    | Sem vulnerabilidades conhecidas                                                                   |

## Não validado (limitação do ambiente)

- **Conexão real com PostgreSQL/Supabase e `prisma migrate`**: sem credenciais e sem acesso a `binaries.prisma.sh`. Nenhuma migração existe ainda.
- **Playwright E2E**: Chromium não pôde ser baixado; o smoke test e o job `e2e` do CI **não foram executados**.
- **Workflow de CI**: escrito, mas não executado no GitHub.
- Neste sandbox o `prisma generate` precisou de `PRISMA_SCHEMA_ENGINE_BINARY=/bin/true` para pular um download; **na sua máquina não é necessário**.

## Problemas conhecidos

- ESLint 9 sem suporte upstream (decisão 3). `lucide-react` e `Button` ainda não são usados em telas.
- Git: repositório inicializado, sem remoto configurado.

## Pendências (dependem do usuário)

Criar projeto Supabase e preencher `apps/web/.env.local`; criar repositório no GitHub e projeto na Vercel; rodar `pnpm e2e` após `playwright install chromium`.

## Próximo passo recomendado

Fase 2: modelos Prisma (organizations, users, organization_members), Supabase Auth, RLS, proteção de rotas, CSP.
