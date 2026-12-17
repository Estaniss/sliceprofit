# Arquitetura

Monólito modular em monorepo pnpm. Sem microsserviços; backend = Server Actions e Route Handlers do Next.js.

## Camadas e dependências permitidas

```
app/ (rotas) ─┐
components/   ├─► server/actions ─► server/services ─► server/repositories ─► server/db (Prisma)
features/     │                         │
lib/ ─────────┘                         └─► @sliceprofit/pricing-engine (puro)
```

- **`apps/web/src/app`, `components`, `features`, `lib`**: não podem importar Prisma, Supabase, `pg`, `server/db` nem `server/repositories`.
- **`server/actions`**: valida a entrada (Zod), resolve usuário/organização pela sessão e chama services.
- **`server/services`**: casos de uso e regras de aplicação; usam repositories e o pricing-engine.
- **`server/repositories`**: único ponto com acesso a dados; toda consulta filtra por `organization_id`.
- **`server/db`**: cliente Prisma (`getDb()`), criado sob demanda.
- **`packages/pricing-engine`**: cálculo determinístico e puro. Não importa React, Next, Prisma, Supabase nem `@/*`.

As fronteiras são verificadas pelo ESLint (`no-restricted-imports` em `eslint.config.mjs`) e foram testadas com violações propositais.

## Criadas por necessidade (não antecipadas)

Pastas `features/*`, `server/actions|services|repositories` e `packages/pricing-engine/{calculators,formulas,types,validators}` serão criadas junto com o primeiro código que as usar (Fases 2–4). `packages/domain` só será criado se surgir tipo compartilhado entre engine e app.

## Dados e segurança

- Prisma 7 com adapter `pg`. Runtime usa `DATABASE_URL` (pooler); Prisma CLI usa `DIRECT_URL` (`prisma.config.ts`).
- Multi-tenancy, RLS e papéis: Fase 2. Valores monetários: `Decimal.js` no motor e `NUMERIC` no banco (Fases 3–4).
- Cabeçalhos de segurança básicos em `next.config.ts`; CSP na Fase 2.
- Variáveis validadas com Zod (`lib/env`), sem expor valores em mensagens de erro.
