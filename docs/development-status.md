# Status de desenvolvimento

**Fase atual:** 3 — Cadastros. **Concluída no código** (3a banco/serviços, 3b impressoras e materiais, 3c extras, operações, perfis e despesas). **Próxima:** Fase 4 — motor de precificação (aguardando autorização).
Fase 2: código concluído; validação com Supabase real pendente (`docs/supabase-setup.md`).

## Fase 3c — entregue

Itens extras, operações (por tempo ou valor fixo), perfis de precificação e despesas indiretas: Server Actions, formulários pt-BR, listas e telas de criar/editar; componente `CatalogList` (impressoras e materiais migrados para ele); menu com 7 itens; `monthlyOverheadTotal` no pricing-engine (0.2.0) e `getMonthlyOverheadTotal`.

## Critério de conclusão da Fase 3 ("CRUD funcional, persistido e isolado por organização")

Os 6 cadastros têm criar, listar, editar e desativar, persistidos em PostgreSQL com RLS, testados (97 testes de integração do serviço + ponta a ponta das actions). Falta apenas a confirmação com Supabase real e a conferência visual (abaixo).

## Validações (PostgreSQL 16 local, Node 22, pnpm 12)

| Verificação                                                                  | Resultado                                                                                                                                                                       |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check` (format, typecheck, lint sem avisos, testes, build)             | OK                                                                                                                                                                              |
| Ponta a ponta das actions (pt-BR → payload → action → Zod → serviço → banco) | extras, operações (tempo/fixo/ambos), perfis (padrões 0, soma ≥ 100%), despesas (total só das ativas, exato, isolado por organização, leitura por MEMBER)                       |
| Formulários e páginas (jsdom)                                                | conversão, ambiguidade, troca tempo/valor fixo, soma de percentuais, estados vazios, visão somente leitura                                                                      |
| Mutação: total somando inativas                                              | Detectada. Remover o filtro de organização do código **não** é detectado porque o RLS do banco já isola (defesa em profundidade; a remoção do RLS é detectada nos testes da 3a) |
| Refatoração das listas da 3b para `CatalogList`                              | Testes da 3b continuaram passando                                                                                                                                               |

## Não validado

- **Interface em navegador real:** sem Chromium no sandbox; sem teste visual/E2E das telas. O menu agora tem 7 itens: conferir o aperto no celular e o formulário de Perfis (muitos campos).
- **Supabase real** e `prisma migrate` (ver Fases 2/3a); páginas privadas autenticadas foram testadas com sessão simulada.

## Problemas conhecidos

ESLint 9 sem suporte upstream (decisão 3). Listas sem paginação. O filtro `?inativos=1` não sobrevive ao login.

## Pendências (usuário)

Roteiros manuais dos itens 4 e 5 de `docs/supabase-setup.md`; conferir as telas em desktop e celular.

## Próximo passo

Fase 4: fórmulas do motor (máquina, mão de obra, extras, indiretos, falhas, preço de venda, lotes, arredondamento), com cenários de referência calculados à mão e testes; sem tela.
