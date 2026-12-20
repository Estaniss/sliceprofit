# Regras de cálculo do motor de precificação (v0.3.0)

Implementação: `packages/pricing-engine`. Puro e determinístico (sem React, Next, Prisma, Supabase). Todo valor decimal entra e sai como **texto** (`"89.90"`); cálculos com `decimal.js` (40 dígitos). Entrada inválida lança `PricingInputError` com a lista de campos.

## Escopo dos custos

| Escopo            | O que é                                                               | Efeito                                |
| ----------------- | --------------------------------------------------------------------- | ------------------------------------- |
| **Por tentativa** | materiais, máquina, indiretos, mão de obra `ATTEMPT`                  | sofre a taxa de falha                 |
| **Por unidade**   | mão de obra `UNIT` (acabamento, embalagem), extras `UNIT`             | `× quantidade`, **sem** taxa de falha |
| **Do pedido**     | mão de obra `JOB` (preparação), extras `JOB`, taxa fixa por transação | uma vez só; diluído pela quantidade   |

## Fórmulas (por unidade, `N` = quantidade, `H = horas de impressão × N`)

- **Material:** `consumo (g) × (preço ÷ peso em g) × fator`, com `fator = 1 + desperdício%` **somente** se a perda não estiver incluída no consumo informado (consumo = total, com suportes, brim, raft e purga).
- **Máquina (por hora):** depreciação `compra ÷ vida útil`; energia `(W ÷ 1000) × tarifa`; manutenção `custo ÷ intervalo` (zero sem custo). Custo = `H × (soma)`.
- **Indiretos:** `(despesas fixas mensais ÷ horas produtivas) × H`. Base = **horas de máquina**, não o tempo humano (que já é pago pela mão de obra), para não contar duas vezes.
- **Mão de obra:** `(minutos ÷ 60) × valor da hora`, ou valor fixo.
- **Extras:** `quantidade × preço unitário`.
- **Falhas:** acréscimo = `(soma dos custos por tentativa) × taxa ÷ (1 − taxa)`, em linha própria. Taxa < 100%.
- **Preço:** `(custo total + taxa fixa) ÷ (1 − margem − impostos − marketplace − pagamento)`. A soma dos percentuais deve ser < 100%.
- **Preço mínimo:** mesma fórmula com margem **zero** (impostos e taxas preservados).
- **Lucro:** `faturamento − impostos − taxas − taxa fixa − custo total`. **Margem efetiva:** `lucro ÷ faturamento`.

## Arredondamento (centralizado em `src/rounding.ts`)

1. Cada **linha de custo** é arredondada uma vez, em centavos, **meio para cima**. O **custo total é a soma das linhas exibidas** (o que se vê soma).
2. A linha de falhas é calculada sobre as linhas já arredondadas.
3. **Preços sempre para cima**, em centavos, **por unidade**; o preço total do pedido é `preço unitário × quantidade`. Assim a margem pedida nunca fica abaixo do alvo por arredondamento.
4. Impostos e taxas sobre o faturamento: centavos, meio para cima. Taxas por hora/grama (informativas): 6 casas.
5. Nunca sai `-0.00`.

## Desconto e preço final

- `applyDiscount` (percentual ou valor) parte do preço **sugerido**. Um desconto **nunca** leva o preço abaixo do mínimo: o resultado é limitado ao mínimo e marcado `clamped: true`.
- `evaluatePrice` reavalia qualquer preço unitário (ex.: preço final negociado) e informa lucro, margem e `belowMinimum`, sem precisar da entrada original.

## Lotes

`simulateBatches(entrada, [quantidades])` recalcula o trabalho inteiro para cada quantidade (até 12). Consumo, máquina, indiretos, mão de obra e extras por unidade crescem linearmente; só os custos **do pedido** (preparação, extras do pedido, taxa fixa) são diluídos. Não há desconto: cada cenário é o cálculo completo.

## Fora do escopo desta versão

SLA/MSLA (rejeitadas com `UnsupportedTechnologyError`), importação de 3MF/GCODE, várias peças por mesa, frete.

## Como esta versão foi verificada

- Cenários feitos à mão (`docs/pricing-reference-scenarios.md`).
- Implementação **independente** em Python com frações exatas (`packages/pricing-engine/reference/reference.py`) gera 64 cenários (`src/__fixtures__/golden.json`) que o motor reproduz campo a campo.
- 400 entradas aleatórias com semente fixa para propriedades (soma das linhas, preço mínimo ≤ sugerido, margem atingida...).
- Teste de mutação: 10 quebras deliberadas das regras, todas detectadas.
- **Versão 0.3.0 vira 1.0.0 depois que você validar os cenários de referência** (e as decisões marcadas em `docs/decisions.md`).
