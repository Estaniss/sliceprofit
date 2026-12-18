# Status de desenvolvimento

**Fase atual:** 2 — Autenticação e SaaS. **Código concluído:** 2a (multi-tenancy/RLS) e 2b (autenticação). **Falta:** validação contra um projeto Supabase real (feita por você; roteiro em `docs/supabase-setup.md`).
Próxima fase: 3 — Cadastros (aguardando autorização).

## Entregue

- **2a:** modelos Prisma, migrações de tabelas e RLS, `withTenant`, provisionamento idempotente, testes de integração com PostgreSQL, CI com serviço Postgres.
- **2b:** Supabase Auth via Server Actions (cadastro, login, logout, recuperação e redefinição de senha), `proxy.ts`, `requireAccount()`, `/auth/callback`, páginas `/entrar`, `/cadastrar`, `/recuperar-senha`, `/redefinir-senha` e `/app` (protegida), schemas Zod compartilhados, componentes Input/Label/Alert, testes unitários e E2E de guarda de rotas.

## Validações (PostgreSQL 16 local, Node 22, pnpm 12)

| Verificação                                         | Resultado                                                                                                                                                                                                                                                                                    |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check` (format, typecheck, lint, test, build) | OK, com `TEST_DATABASE_URL`                                                                                                                                                                                                                                                                  |
| Testes web                                          | 78 passando (13 de integração com banco; sem `TEST_DATABASE_URL` ficam _skipped_)                                                                                                                                                                                                            |
| Mutação do RLS (2a)                                 | Suíte detectou as duas quebras                                                                                                                                                                                                                                                               |
| Build de produção (Next 16)                         | OK; `Proxy` reconhecido                                                                                                                                                                                                                                                                      |
| Teste HTTP contra o build (env de exemplo)          | `/app` e `/app/x` → 307 `/entrar?next=…`; `/redefinir-senha` sem sessão → 307 `/recuperar-senha`; páginas públicas 200; callback sem `code` ou com `next=//evil.com` → `/entrar?erro=link_invalido`; cookie de sessão forjado → 307 (sem 500, sem acesso); cabeçalhos de segurança presentes |
| Sem variáveis do Supabase                           | HTTP 500 com mensagem listando só os nomes das variáveis                                                                                                                                                                                                                                     |

## Não validado

- **Fluxos reais com o Supabase** (e-mail de confirmação, login com credenciais reais, recuperação de senha, renovação de sessão): as actions foram testadas com o Supabase simulado. Roteiro manual em `docs/supabase-setup.md`.
- **Supabase como banco:** RLS com `auth.uid()` nativo, FK para `auth.users`, pooler, `prisma migrate deploy`.
- **E2E (Playwright)** e **CI no GitHub**: escritos, não executados (Chromium não baixa no sandbox).
- **Navegador real:** a interação dos formulários foi testada em jsdom; sem teste visual.

## Problemas conhecidos

ESLint 9 sem suporte upstream (decisão 3). Link de e-mail deve ser aberto no mesmo navegador (PKCE). Sem MFA nem verificação de senha vazada. CSP na Fase 7.

## Próximo passo

Você: rodar o roteiro de `docs/supabase-setup.md` e relatar. Depois, Fase 3: cadastros (impressoras, materiais, extras, operações, perfis e despesas), todos com `organization_id`, RLS e acesso via `withTenant`.
