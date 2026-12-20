# Status de desenvolvimento

**Fase atual:** 4 — Motor de precificação. **Concluída no código** (aguardando a validação dos cenários de referência pelo usuário). **Próxima:** Fase 5 — calculadora (aguardando autorização).
Fases 2–3: código concluído; validação com Supabase real pendente (`docs/supabase-setup.md`).

## Fase 4 — entregue

`pricing-engine` 0.3.0: validação de entrada, fórmulas (máquina, mão de obra, extras, indiretos, falhas, preço), `calculatePrice`, `evaluatePrice`, `applyDiscount`, `simulateBatches`, arredondamento centralizado; documentação das regras e dos cenários; implementação de referência independente. **Sem tela** (a calculadora é a Fase 5).

## Validações

| Verificação                                                                                                                                                                                                                                                                 | Resultado                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Cenários feitos à mão (A; B com 1, 5 e 10 unidades)                                                                                                                                                                                                                         | valores literais conferidos                                                                      |
| Referência independente em Python (frações exatas) × motor                                                                                                                                                                                                                  | 64 cenários idênticos campo a campo                                                              |
| Propriedades em 400 entradas aleatórias (semente fixa)                                                                                                                                                                                                                      | soma das linhas, mínimo ≤ sugerido, margem atingida, sem NaN                                     |
| Teste de mutação (10 quebras: falha em tudo, desperdício duplo, preço sem arredondar para cima, mínimo com margem, falha sem dividir, taxa fixa por unidade, desconto sem limite, validação de 100% removida, indiretos sobre horas com falha, total sem a linha de falhas) | todas detectadas                                                                                 |
| Testes do motor                                                                                                                                                                                                                                                             | 143 passando                                                                                     |
| Erro encontrado nos testes                                                                                                                                                                                                                                                  | uma conta minha à mão estava errada (2,45 em vez de 2,70); o motor e a referência estavam certos |

## Não validado

- **Você precisa conferir** `docs/pricing-reference-scenarios.md` (calculadora) e as decisões **47, 48 e 51** de `docs/decisions.md`: o prompt deixa essas regras abertas.
- Integração com a interface e com os cadastros (Fase 5): o motor ainda não é chamado por nenhuma tela.
- Supabase real e navegador real (pendências das fases anteriores).

## Problemas conhecidos

ESLint 9 sem suporte upstream (decisão 3). Uma peça por mesa (sem várias peças por impressão).

## Pendências (usuário)

Conferir os cenários e as decisões 47/48/51; avisar se alguma regra deve mudar (a mudança é pontual e os testes mostram o efeito).

## Próximo passo

Fase 5: tela de precificação (dados da peça, impressora e tempo, materiais, acabamentos e extras, perfil, resultado), simulação de lotes e desconto, chamando o motor pelo servidor com os cadastros.
