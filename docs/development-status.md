# Status de desenvolvimento

**Fase atual:** 5 — Calculadora. **Concluída no código** (5a servidor + 5b tela). **Próxima:** Fase 6 — orçamentos (aguardando autorização).
Pendências de validação: motor (decisões 47, 48, 51 e cenários), Supabase real, conferência visual das telas.

## Fase 5b — entregue

Página `/app/precificar` (menu "Precificar"): formulário com as seções 1 a 5, linhas repetíveis de materiais, operações e extras, conversão pt-BR, validação com o schema do servidor; resultado na mesma página (cinco números principais, composição, impostos e taxas, materiais, simulação por quantidade, desconto); aviso de resultado desatualizado; estado vazio que orienta o que cadastrar.

## Validações (PostgreSQL 16 local)

| Verificação                                                                                                                                                                       | Resultado                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check` (format, typecheck, lint sem avisos, testes, build)                                                                                                                  | OK                                                                                                                            |
| Resultado exibe os números do cenário A feito à mão (R$ 10,80 / 12,00 / 18,00 / 5,40 / 30,00%)                                                                                    | Conferido nos testes, com dados gerados pelo motor                                                                            |
| Contrato formulário ⇄ servidor com cadastros reais: textos pt-BR → pedido → serviço → motor                                                                                       | Cenário B (63,38 / 120,70) e lotes (120,70 / 89,42 / 85,51); minutos informados; desconto; campos vazios viram erros de campo |
| Formulário: validação, ambiguidade ("1.800"), erros do servidor mapeados a campos aninhados, linhas, operação por tempo × fixa, desatualizado, desconto reenviando o mesmo pedido | 68 testes de componente                                                                                                       |
| Rota nova sem sessão                                                                                                                                                              | redireciona para o login                                                                                                      |

## Não validado

- **Visual em navegador real:** sem Chromium no sandbox; layout, responsividade (formulário longo e tabelas), foco e leitura por leitor de tela só foram verificados em jsdom e por revisão. **Conferir no desktop e no celular.**
- Fluxos autenticados reais (Supabase), `prisma migrate`, E2E, CI no GitHub.
- Nada é salvo: o resultado some ao recarregar a página (salvar é a Fase 6).

## Problemas conhecidos

ESLint 9 sem suporte upstream (decisão 3). Uma peça por mesa. Formulário longo em telas pequenas.

## Pendências (usuário)

Roteiro do item 6 de `docs/supabase-setup.md` (reproduzir o cenário B pela tela); decisões 47/48/51 do motor; conferir visualmente.

## Próximo passo

Fase 6: salvar orçamento com snapshot imutável (entrada, resultado e versão do motor), histórico, versões, duplicação, clientes opcionais, status e PDF.
