# Cenários de referência (feitos à mão)

Calculáveis numa calculadora comum. Os testes (`hand-scenarios.test.ts`) usam estes valores literais.

## A. Máquina e material, sem falhas nem indiretos (1 unidade)

Impressora R$ 2.400 / 6.000 h, 200 W, manutenção R$ 300 a cada 500 h; tarifa R$ 0,80/kWh; 5 h; PLA 50 g de um rolo de 1 kg a R$ 100. Margem 30%, impostos 6%, pagamento 4%.

| Item              | Conta                                    | R$             |
| ----------------- | ---------------------------------------- | -------------- |
| Depreciação       | 2.400 ÷ 6.000 = 0,40/h × 5               | 2,00           |
| Energia           | 0,2 kW × 0,80 = 0,16/h × 5               | 0,80           |
| Manutenção        | 300 ÷ 500 = 0,60/h × 5                   | 3,00           |
| Material          | 50 g × 0,10                              | 5,00           |
| **Custo total**   |                                          | **10,80**      |
| Preço mínimo      | 10,80 ÷ (1 − 0,06 − 0,04) = 10,80 ÷ 0,90 | **12,00**      |
| Preço sugerido    | 10,80 ÷ (1 − 0,40) = 10,80 ÷ 0,60        | **18,00**      |
| Lucro no sugerido | 18,00 − 1,08 (6%) − 0,72 (4%) − 10,80    | **5,40** (30%) |

## B. Completo (1, 5 e 10 unidades)

Impressora R$ 3.000 / 10.000 h, 250 W, sem manutenção; tarifa R$ 1,00; 4 h por unidade; mão de obra R$ 30/h; indiretos R$ 800/mês ÷ 160 h = 5,00/h; falha 10%; margem 25%, impostos 6%, marketplace 12%, pagamento 2%, taxa fixa R$ 3,00 (divisor 1 − 0,45 = 0,55; mínimo: 1 − 0,20 = 0,80).
Materiais: PLA 40 g, R$ 120/kg, desperdício 5% **não** incluído → 40 × 0,12 × 1,05 = 5,04; PETG suporte 10 g, R$ 80/500 g, perda 10% **já incluída** → 10 × 0,16 = 1,60.
Mão de obra: preparação 30 min (pedido) = 15,00; remover da mesa 6 min (tentativa) = 3,00; lixar 12 min (unidade) = 6,00; embalagem fixa 2,50 (unidade). Extras: 4 parafusos × 0,25 = 1,00 (unidade); caixa 3,50 (pedido).

| Linha                                     | 1 un           | 5 un            | 10 un           |
| ----------------------------------------- | -------------- | --------------- | --------------- |
| Materiais (6,64 × N)                      | 6,64           | 33,20           | 66,40           |
| Depreciação (0,30/h × 4 × N)              | 1,20           | 6,00            | 12,00           |
| Energia (0,25/h × 4 × N)                  | 1,00           | 5,00            | 10,00           |
| Indiretos (5,00/h × 4 × N)                | 20,00          | 100,00          | 200,00          |
| Mão de obra por tentativa (3,00 × N)      | 3,00           | 15,00           | 30,00           |
| **Base por tentativa**                    | 31,84          | 159,20          | 318,40          |
| Falhas (base × 0,10/0,90)                 | 3,54           | 17,69           | 35,38           |
| Mão de obra por unidade (8,50 × N)        | 8,50           | 42,50           | 85,00           |
| Preparação (pedido)                       | 15,00          | 15,00           | 15,00           |
| Extras por unidade (1,00 × N)             | 1,00           | 5,00            | 10,00           |
| Caixa (pedido)                            | 3,50           | 3,50            | 3,50            |
| **Custo total**                           | **63,38**      | **242,89**      | **467,28**      |
| Mínimo: (custo + 3) ÷ 0,80 → unitário ↑   | 82,98          | 61,48           | 58,79           |
| Sugerido: (custo + 3) ÷ 0,55 → unitário ↑ | **120,70**     | **89,42**       | **85,51**       |
| Total do pedido                           | 120,70         | 447,10          | 855,10          |
| Lucro no sugerido                         | 30,19 (25,01%) | 111,79 (25,00%) | 213,80 (25,00%) |

Observações: 31,84 ÷ 9 = 3,5377… → 3,54. 66,38 ÷ 0,55 = 120,6909… → 120,70. 245,89 ÷ 0,55 ÷ 5 = 89,4145… → 89,42 (sempre para cima). O preço unitário cai com a quantidade **só** porque preparação, caixa e taxa fixa são diluídas.

## C. Desconto (cenário B, 1 unidade: sugerido 120,70; mínimo 82,98)

| Desconto | Pedido | Resultado                         |
| -------- | ------ | --------------------------------- |
| 10%      | 108,63 | 108,63, lucro 20,52               |
| R$ 5,00  | 115,70 | 115,70                            |
| 40%      | 72,42  | **limitado a 82,98** (lucro 0,00) |
