# Status de desenvolvimento

**Fase atual:** 6 — Orçamentos. **Concluída:** 6a (banco, snapshot imutável, serviços; sem telas). **Próximas:** 6b (salvar a partir da calculadora, histórico, detalhe com versões, status, duplicar, clientes) e 6c (PDF).
Pendências de validação: motor (decisões 47/48/51), Supabase real, conferência visual das telas da 5b.
**Ordem de aplicação dos patches:** 0009 (5b) antes do 0010 (6a).

## Fase 6a — entregue

Tabelas `customers`, `quotes`, `quote_versions`, `quote_items`, `quote_materials`, `quote_operations`, `quote_extras` (migrações `quotes_tables` e `quotes_rls`); serviços de orçamento e de clientes; `calculateDetailed` (expõe a entrada exata do motor); schemas e transições de status; testes.

## Validações (PostgreSQL 16 local)

| Verificação                                                                                                        | Resultado                                                      |
| ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| Salvar grava snapshot completo e linhas; reaplicar o motor à entrada gravada reproduz o resultado (63,38 / 120,70) | OK                                                             |
| Mudar material, impressora e perfil depois: orçamentos antigos idênticos; cálculo novo difere                      | OK                                                             |
| Versões (incremento, anteriores intactas, 8 simultâneas sem colisão), só rascunho recebe versão                    | OK                                                             |
| Status (fluxo, datas, transições proibidas), duplicação sem recalcular, numeração concorrente                      | OK                                                             |
| Preço final (padrão sugerido; mínimo aceito; abaixo recusado sem gravar)                                           | OK                                                             |
| Banco: versões imutáveis, autoria não forjável, FK composta entre organizações, CHECKs, anon/sem identidade        | OK                                                             |
| Mutação do serviço (10 quebras)                                                                                    | Todas detectadas (uma exigiu reforçar o teste de concorrência) |

## Não validado

- **Não há tela de orçamentos ainda**: nada é visível na interface (6b).
- PDF (6c). Supabase real e `prisma migrate`. Navegador real.

## Problemas conhecidos

ESLint 9 sem suporte upstream (decisão 3). Histórico limitado a 200 itens. Uma peça por orçamento.

## Pendências (usuário)

Confirmar a decisão 71 (MEMBER cria orçamentos e clientes); aplicar 0009 e 0010 nesta ordem.

## Próximo passo

6b: botão "Salvar orçamento" na calculadora (cliente e preço final opcionais), lista `/app/orcamentos` com filtros, detalhe com versões, mudança de status, duplicar, nova versão e clientes (`/app/clientes`).
