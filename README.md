# SliceProfit

Plataforma SaaS de precificação para impressão 3D (FDM no MVP): custo real de fabricação, preço mínimo e sugerido, simulação de lotes e orçamentos.

> Estado: **Fase 1 (fundação) concluída**. Veja [`docs/development-status.md`](docs/development-status.md).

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

## Estrutura

```
apps/web/            Next.js (App Router) — interface e camada de servidor
packages/pricing-engine/   Motor de precificação puro (sem React/Next/Prisma/Supabase)
prisma/              Schema e migrações (Prisma 7 + PostgreSQL)
docs/                Arquitetura, decisões e status
```

Detalhes em [`docs/architecture.md`](docs/architecture.md) e [`docs/decisions.md`](docs/decisions.md).
