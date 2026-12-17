# Status de desenvolvimento

**Fase atual:** 2 — Autenticação e SaaS. **Concluído:** 2a (multi-tenancy e RLS). **Próximo:** 2b (Supabase Auth, telas e proteção de rotas).
Fase 1 (fundação): concluída e validada.

## Fase 2a — entregue

Modelos Prisma (`Organization`, `User`, `OrganizationMember`, enum de papéis); migrações `tenancy_tables` e `tenancy_rls`; `withTenant`; `provisionAccount`/`findAccountContext` (repositório); `getOrCreateAccount` (serviço); validação de nomes (Zod); testes de integração; CI com serviço PostgreSQL.

## Validações (PostgreSQL 16 local, Node 22, pnpm 12)

| Verificação                                                      | Resultado                                                    |
| ---------------------------------------------------------------- | ------------------------------------------------------------ |
| Testes de integração (RLS + provisionamento)                     | 15 passando                                                  |
| Teste de mutação (RLS desligado; política sem checagem de papel) | A suíte falhou nos dois casos e voltou a passar ao restaurar |
| Demais testes unitários                                          | 9 passando                                                   |

Cenários cobertos: isolamento de organização, perfis e vínculos; colegas visíveis; UPDATE de outra organização afeta 0 linhas; OWNER renomeia e MEMBER não; sem INSERT/DELETE; sem claims nada é visível; `anon` negado; `userId` inválido rejeitado; provisionamento idempotente e concorrente (8 chamadas simultâneas, 1 organização).

## Não validado

- **Supabase real** (RLS com `auth.uid()` nativo, FK para `auth.users`, pooler): os testes usam PostgreSQL puro com `auth.uid()` equivalente criado pela migração. Validar após `prisma migrate deploy` (ver pendências).
- **`prisma migrate`**: o sandbox não baixa o schema-engine. O SQL das tabelas foi escrito no formato do Prisma e exercitado pelo Prisma Client, mas a ausência de drift não foi checada pela ferramenta.
- E2E e CI no GitHub (job com serviço Postgres) ainda não executados.

## Pendências (usuário)

Aplicar `pnpm exec prisma migrate deploy` no Supabase; conferir com `pnpm exec prisma migrate diff` que não há drift; rodar `pnpm test` com `TEST_DATABASE_URL`.

## Problemas conhecidos

ESLint 9 sem suporte upstream (decisão 3). O arquivo `0001-fase-1-fundacao.patch` foi versionado na raiz; pode ser removido (`git rm`).

## Próximo passo

Fase 2b: `@supabase/ssr`, `proxy.ts`, cadastro/login/logout/recuperação de senha, área `/app` protegida validando a sessão no servidor.
