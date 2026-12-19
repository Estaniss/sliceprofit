# Status de desenvolvimento

**Fase atual:** 3 — Cadastros. **Concluído:** 3a (banco, RLS, serviços) e 3b (navegação, Impressoras e Materiais). **Próximo:** 3c (Extras, Operações, Perfis de precificação e Despesas indiretas).
Fase 2: código concluído; validação com Supabase real pendente (`docs/supabase-setup.md`).

## Fase 3b — entregue

Layout do `/app` com menu lateral/mobile; Server Actions de impressoras e materiais; conversão e formatação de números pt-BR; resolver de formulário reutilizando o schema do servidor; componentes `Select`, `Badge`, `PageHeader`, `EmptyState`, `StatusToggle`, `AppNav`; páginas de lista, criação e edição de Impressoras e Materiais (estados vazios, mostrar inativos, visão somente leitura para MEMBER).

## Validações (PostgreSQL 16 local, Node 22, pnpm 12)

| Verificação                                                                              | Resultado                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check` (format, typecheck, lint sem avisos, testes, build)                         | OK                                                                                                                                                                                             |
| Testes web                                                                               | 301 passando (com banco); pricing-engine 13                                                                                                                                                    |
| Ponta a ponta sem UI: texto pt-BR → payload → Server Action → Zod → serviço → PostgreSQL | 9 cenários (exatidão decimal, papéis, outra organização, `organizationId` forjado ignorado, status inválido, custo por grama)                                                                  |
| Formulários (jsdom): conversão, ambiguidade, erros do servidor, edição                   | passando                                                                                                                                                                                       |
| Build + HTTP                                                                             | 6 rotas novas listadas; sem sessão → 307 para `/entrar?next=…` (impressoras e materiais, lista/nova/editar)                                                                                    |
| Bug encontrado pelos testes                                                              | O formulário enviava ao servidor a saída transformada do Zod (`null`, `"0"`), que o schema do servidor recusa: cadastrar sem fabricante falharia. Corrigido (payload vem dos textos digitados) |

## Não validado

- **Interface em navegador real:** sem Chromium no sandbox, não houve teste visual nem E2E das telas; layout, responsividade e foco foram testados só em jsdom e por revisão de código.
- **Fluxos autenticados reais** (Supabase) e `prisma migrate` (ver Fase 2/3a).
- Páginas privadas não foram abertas autenticadas via HTTP (exigem Supabase); foram testadas renderizando os componentes de servidor com sessão simulada.

## Problemas conhecidos

ESLint 9 sem suporte upstream (decisão 3). Listas sem paginação. Ao voltar do login, o filtro `?inativos=1` não é preservado (só o caminho).

## Pendências (usuário)

Roteiro manual do item 4 de `docs/supabase-setup.md`; conferir visualmente as telas em desktop e celular.

## Próximo passo

3c: Extras (itens), Operações (por tempo ou valor fixo), Perfis de precificação (com validação margem + impostos + taxas < 100%) e Despesas indiretas (com o total mensal), reaproveitando serviços, formulário pt-BR e padrão de lista.
