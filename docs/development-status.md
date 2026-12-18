# Status de desenvolvimento

**Fase atual:** 3 — Cadastros. **Concluído:** 3a (banco, RLS, serviços, validação, custo por grama; sem telas). **Próximo:** 3b (navegação do `/app`, telas de Impressoras e Materiais) e 3c (Extras, Operações, Perfis, Despesas).
Fase 2: código concluído; validação com Supabase real pendente (ver `docs/supabase-setup.md`).

## Fase 3a — entregue

6 tabelas com RLS e CHECKs (migrações `catalog_tables` e `catalog_rls`); schemas Zod por cadastro; helpers decimais; erros de domínio; serviço CRUD genérico com checagem de papel; DTOs; `materialCostPerGram` (+ `decimal.js`) no pricing-engine (0.1.0); testes.

## Validações (PostgreSQL 16 local, Node 22, pnpm 12)

| Verificação                                                                                                            | Resultado                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Testes de integração dos 6 cadastros (isolamento, papéis, RLS direto, CHECK, ciclo de ativo/inativo, exatidão decimal) | 97 passando                                                                                   |
| Teste de mutação (RLS desligado; política sem papel; sem checagem no serviço; GRANT amplo; CHECKs removidos)           | Suíte falhou em todos (18/6/6/6/21 testes) e voltou a 97/97 ao restaurar                      |
| Testes unitários (schemas, decimais, espelhamento de enums Zod↔Prisma)                                                 | passando                                                                                      |
| pricing-engine                                                                                                         | 13 testes                                                                                     |
| Bug encontrado pelos testes                                                                                            | Entrada como "1,5" ou "abc" lançava exceção do Decimal em vez de erro de validação; corrigido |

## Não validado

- **Supabase real** (Fase 2 e RLS com `auth.uid()` nativo) e **`prisma migrate`** (sem schema-engine no sandbox: SQL escrito no formato do Prisma e exercitado pelo Prisma Client, mas sem verificação de drift pela ferramenta).
- E2E (Playwright) e CI no GitHub; navegador real.
- Não há telas de cadastro ainda (3b/3c); portanto nada disto é visível na interface.

## Problemas conhecidos

ESLint 9 sem suporte upstream (decisão 3). Listas sem paginação (adequado ao porte do MVP).

## Pendências (usuário)

Aplicar `pnpm exec prisma migrate deploy` (agora com 4 migrações) e `prisma migrate diff` para checar drift; roteiro de `docs/supabase-setup.md`.

## Próximo passo

3b: layout do `/app` com navegação (sidebar/mobile), Server Actions dos cadastros, conversão de números pt-BR e telas de Impressoras e Materiais (lista, criar, editar, desativar, estados vazios).
