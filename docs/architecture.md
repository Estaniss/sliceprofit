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

## Multi-tenancy e RLS (Fase 2a)

- Tabelas: `organizations`, `users` (perfil; `id` = `auth.users.id`) e `organization_members` (papel OWNER/ADMIN/MEMBER). Toda tabela de negócio futura terá `organization_id`, RLS habilitado e `REVOKE` explícito para `anon`/`authenticated`.
- **Duas formas de acesso ao banco:**
  - `withTenant(userId, fn)` (`server/db/tenant.ts`): transação em que o Postgres assume a role `authenticated` com `auth.uid() = userId`; as políticas RLS valem para o Prisma. É o caminho de TODA consulta de dados.
  - `getDb()` direto (dono das tabelas, ignora RLS): somente para provisionar contas (`provisionAccount`).
- O `userId` vem sempre da sessão validada no servidor; a organização é resolvida pelo vínculo em `organization_members`, nunca por dado do cliente.
- Funções auxiliares das políticas ficam no schema `app` (fora da API REST do Supabase), com `SECURITY DEFINER` para evitar recursão de RLS.
- Políticas atuais: ler a própria organização/colegas/vínculos; renomear organização só OWNER/ADMIN; sem INSERT/DELETE por usuários; `anon` sem acesso.
- Provisionamento: lazy e idempotente (`getOrCreateAccount`), com lock por usuário contra concorrência.

## Segurança e ambiente

- Prisma 7 com adapter `pg`. Runtime usa `DATABASE_URL` (pooler); Prisma CLI usa `DIRECT_URL` (`prisma.config.ts`).
- Valores monetários: `Decimal.js` no motor e `NUMERIC` no banco (Fases 3–4).
- Cabeçalhos de segurança básicos em `next.config.ts`; CSP na Fase 7.
- Variáveis validadas com Zod (`lib/env`), sem expor valores em mensagens de erro.
