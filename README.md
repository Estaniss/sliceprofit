# SliceProfit

Plataforma SaaS de precificação para impressão 3D (FDM no MVP): custo real de fabricação, preço mínimo e sugerido, simulação de lotes e orçamentos.

> Estado: **Fase 2 (autenticação e SaaS) concluída no código**; validação com Supabase real pendente (ver [`docs/supabase-setup.md`](docs/supabase-setup.md)). Veja [`docs/development-status.md`](docs/development-status.md).

## Requisitos

- Node.js ≥ 22.12 (`.nvmrc`)
- pnpm 12 (`corepack enable` ou `npm i -g pnpm@12.29.0`)
- Projeto Supabase (PostgreSQL) para usar o banco — não é necessário para build, lint e testes unitários

## Primeiros passos

```bash
pnpm install                                  # também executa `prisma generate`
cp apps/web/.env.example apps/web/.env.local  # preencha com seus valores
pnpm dev                                      # http://localhost:3000
```

## Comandos

| Comando                            | O que faz                                         |
| ---------------------------------- | ------------------------------------------------- |
| `pnpm dev` / `build` / `start`     | Servidor de desenvolvimento / build / produção    |
| `pnpm typecheck`                   | TypeScript strict em todos os workspaces          |
| `pnpm lint`                        | ESLint (inclui fronteiras arquiteturais)          |
| `pnpm test`                        | Vitest em todos os workspaces                     |
| `pnpm e2e`                         | Playwright (requer `playwright install chromium`) |
| `pnpm format` / `format:check`     | Prettier                                          |
| `pnpm db:validate` / `db:generate` | Valida o schema / gera o Prisma Client            |
| `pnpm check`                       | format:check + typecheck + lint + test + build    |

## Supabase

Configuração do projeto, do painel de autenticação e roteiro de validação manual: [`docs/supabase-setup.md`](docs/supabase-setup.md). O site exige `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `NEXT_PUBLIC_APP_URL` em `apps/web/.env.local`.

## Testes de integração (banco)

Os testes `*.int.test.ts` (RLS e provisionamento) usam PostgreSQL real e só rodam se `TEST_DATABASE_URL` estiver definida; sem ela aparecem como _skipped_. **O banco é recriado a cada execução** (schemas `public`, `app` e `auth` são apagados), por isso o nome precisa terminar em `_test`.

```bash
createdb sliceprofit_test
TEST_DATABASE_URL=postgresql://usuario:senha@localhost:5432/sliceprofit_test pnpm test
# PowerShell: $env:TEST_DATABASE_URL="postgresql://..."; pnpm test
```

Nunca aponte para o banco do Supabase. As migrações são aplicadas no Supabase com `pnpm exec prisma migrate deploy` (usa `DIRECT_URL`).

## Estrutura

```
apps/web/            Next.js (App Router) — interface e camada de servidor
packages/pricing-engine/   Motor de precificação puro (sem React/Next/Prisma/Supabase)
prisma/              Schema e migrações (Prisma 7 + PostgreSQL)
docs/                Arquitetura, decisões e status
```

Detalhes em [`docs/architecture.md`](docs/architecture.md) e [`docs/decisions.md`](docs/decisions.md).
