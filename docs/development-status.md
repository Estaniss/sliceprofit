# Status de desenvolvimento

**Fase atual:** 5 — Calculadora. **Concluída:** 5a (servidor: pedido, serviço, action). **Próxima:** 5b (tela: formulário, resultado detalhado, lotes e desconto).
Fase 4 (motor 0.3.0): aguardando a validação dos cenários e das decisões 47, 48 e 51. Fases 2–3: validação com Supabase real pendente.

## Fase 5a — entregue

Schema do pedido de cálculo; `buildEngineInput` (puro); `runCalculation` (carrega cadastros ativos da organização, calcula, simula lotes, aplica desconto, traduz erros do motor para campos); `calculateAction`; testes.

## Validações (PostgreSQL 16 local)

| Verificação                                                                                                        | Resultado                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cenários A e B da Fase 4 reproduzidos **a partir de cadastros reais no banco**                                     | Custo 10,80 / 63,38; sugerido 18,00 / 120,70; lotes 1-5-10 (120,70 / 89,42 / 85,51); desconto de 10% (lucro 20,52) e de 40% (limitado ao mínimo 82,98) |
| Preços enviados pelo cliente                                                                                       | Ignorados (resultado idêntico ao do pedido honesto)                                                                                                    |
| Isolamento, inativos, SLA/MSLA, operação fixa com minutos, minutos substituídos, indiretos ativos/inativos, MEMBER | Cobertos                                                                                                                                               |
| Mutação do serviço (6: inativos, flag de perda incluída, minutos, indiretos, escopo, desconto)                     | Todas detectadas                                                                                                                                       |

## Não validado

- **Não há tela ainda** (5b): nada disto é visível na interface.
- Navegador real, Supabase real e `prisma migrate` (pendências antigas).

## Problemas conhecidos

ESLint 9 sem suporte upstream (decisão 3). Uma peça por mesa.

## Próximo passo

5b: página `/app/precificar` com as 6 seções do prompt (peça, impressora e tempo, materiais, acabamentos e extras, perfil, resultado), recálculo sem trocar de página, simulação de lotes e desconto.
