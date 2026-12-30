# Arquitetura

Monólito modular em monorepo pnpm. Sem microsserviços; backend = Server Actions e Route Handlers do Next.js.

## Camadas e dependências permitidas

```
app/ (rotas) ─┐
components/   ├─► server/actions ─► server/services ─► server/repositories ─► server/db (Prisma)
features/     │                         │
lib/ ─────────┘                         └─► @sliceprofit/pricing-engine (puro)
```

- **`apps/web/src/app`, `components`, `features`, `lib`**: não podem importar Prisma, Supabase, `pg`, `server/db` nem `server/repositories`.
- **`server/actions`**: valida a entrada (Zod), resolve usuário/organização pela sessão e chama services.
- **`server/services`**: casos de uso e regras de aplicação; usam repositories e o pricing-engine.
- **`server/repositories`**: único ponto com acesso a dados; toda consulta filtra por `organization_id`.
- **`server/db`**: cliente Prisma (`getDb()`), criado sob demanda.
- **`packages/pricing-engine`**: cálculo determinístico e puro. Não importa React, Next, Prisma, Supabase nem `@/*`.

As fronteiras são verificadas pelo ESLint (`no-restricted-imports` em `eslint.config.mjs`) e foram testadas com violações propositais.

## Criadas por necessidade (não antecipadas)

Pastas `features/*`, `server/actions|services|repositories` e `packages/pricing-engine/{calculators,formulas,types,validators}` serão criadas junto com o primeiro código que as usar (Fases 2–4). `packages/domain` só será criado se surgir tipo compartilhado entre engine e app.

## Multi-tenancy e RLS (Fase 2a)

- Tabelas: `organizations`, `users` (perfil; `id` = `auth.users.id`) e `organization_members` (papel OWNER/ADMIN/MEMBER). Toda tabela de negócio futura terá `organization_id`, RLS habilitado e `REVOKE` explícito para `anon`/`authenticated`.
- **Duas formas de acesso ao banco:**
  - `withTenant(userId, fn)` (`server/db/tenant.ts`): transação em que o Postgres assume a role `authenticated` com `auth.uid() = userId`; as políticas RLS valem para o Prisma. É o caminho de TODA consulta de dados.
  - `getDb()` direto (dono das tabelas, ignora RLS): somente para provisionar contas (`provisionAccount`).
- O `userId` vem sempre da sessão validada no servidor; a organização é resolvida pelo vínculo em `organization_members`, nunca por dado do cliente.
- Funções auxiliares das políticas ficam no schema `app` (fora da API REST do Supabase), com `SECURITY DEFINER` para evitar recursão de RLS.
- Políticas atuais: ler a própria organização/colegas/vínculos; renomear organização só OWNER/ADMIN; sem INSERT/DELETE por usuários; `anon` sem acesso.
- Provisionamento: lazy e idempotente (`getOrCreateAccount`), com lock por usuário contra concorrência.

## Autenticação (Fase 2b)

- **O navegador não fala com o Supabase.** Cadastro, login, logout e recuperação são Server Actions (`server/actions/auth.ts`); a sessão fica em cookies gerenciados por `@supabase/ssr` no servidor. Não há cliente Supabase de navegador.
- `src/proxy.ts` (Next 16) renova a sessão e faz o redirecionamento **otimista** de rotas (`lib/auth/routes.ts`), lendo `getClaims()` (assinatura verificada). Cabeçalhos anti-cache do `@supabase/ssr` são aplicados às respostas.
- **Fonte de verdade:** `requireAccount()` (`server/auth/session.ts`) confirma o usuário com `getUser()`, resolve a organização e o papel no servidor e é chamado por toda página privada (o layout não re-executa a cada navegação).
- Links de e-mail (confirmação e recuperação) passam por `/auth/callback` (troca de `code` PKCE) e seguem para um `next` sempre interno (`safeRedirectPath`).
- Formulários (React Hook Form) e servidor usam os **mesmos schemas Zod** (`features/auth/schemas.ts`); as actions recebem `unknown` e validam de novo.
- Não-enumeração de contas: cadastro e recuperação respondem igual exista ou não o e-mail; login devolve mensagem genérica.
- Rotas: `/entrar`, `/cadastrar`, `/recuperar-senha`, `/redefinir-senha` (públicas); `/app` (privada).

## Cadastros (Fase 3a)

Tabelas `printers`, `materials`, `extra_items`, `labor_operations`, `pricing_profiles` e `overhead_expenses`: todas com `organization_id`, `status` (ACTIVE/INACTIVE), RLS e CHECK constraints.

- **Serviços:** `createCatalogService` (`server/services/catalog/factory.ts`) gera o CRUD padrão (`list`, `get`, `create`, `update`, `setStatus`) para cada cadastro. A organização vem de `account` (sessão), nunca da entrada; a entrada é revalidada com o schema Zod (`features/*/schemas.ts`); toda consulta usa `withTenant` e filtra também por `organizationId`.
- **Permissões:** qualquer membro lê; só OWNER/ADMIN cria e edita (serviço **e** RLS). Não existe exclusão: desativa-se (`setStatus`); a role `authenticated` nem recebe `DELETE`. `organization_id` e `created_at` não podem ser alterados (GRANT de colunas explícito).
- **Valores:** dinheiro e medidas trafegam como **texto decimal** (`"89.90"`), são `NUMERIC` no banco e `Decimal.js` nos cálculos. DTOs (`dto.ts`) são serializáveis. O custo por grama do material vem do `pricing-engine` (`materialCostPerGram`).
- **Integridade no banco:** CHECKs espelham as regras (preço ≥ 0, peso > 0, margem + impostos + taxas < 100%, operação por tempo exige minutos etc.), para que nem um bug de código grave dados inválidos.
- **Despesas fixas mensais:** não são um campo do perfil; são a soma das despesas indiretas ativas (evita contar a mesma despesa duas vezes).

## Interface dos cadastros (Fase 3b)

- **Navegação:** menu lateral no desktop e barra rolável no mobile (`components/app-nav.tsx`), só com páginas que existem; página atual marcada com `aria-current`.
- **Rotas:** `/app/impressoras` e `/app/materiais` (lista, `?inativos=1` para incluir inativos), `/nova` e `/[id]` (edição). MEMBER vê as listas sem botões de ação e é redirecionado se abrir criar/editar.
- **Server Actions** (`server/actions/printers.ts`, `materials.ts`): `create`, `update` e `setStatus`. `runAction` resolve a conta pela sessão, chama o serviço e converte erros de domínio em resultado para o formulário; sucesso revalida a lista e redireciona.
- **Números pt-BR** (`lib/format/number.ts`): o usuário digita "1.234,56"; o servidor só recebe texto com ponto decimal ("1234.56"). Com vírgula, ponto é milhar; sem vírgula, um ponto é decimal ("89.90"), **exceto** quando parece milhar ("1.800"): é recusado como ambíguo para nunca gravar R$ 1,80 no lugar de R$ 1.800. Exibição também sobre texto (sem `Number`).
- **Formulários** (React Hook Form): `createPtBrResolver` converte e valida com o **mesmo schema Zod do servidor**. O payload enviado sai dos textos digitados (`getValues`), nunca do resultado transformado pelo Zod.
- Custo por grama: exibido na lista, calculado no servidor pelo pricing-engine.

## Demais cadastros (Fase 3c)

- **Rotas:** `/app/extras` (itens), `/app/operacoes`, `/app/perfis`, `/app/despesas`, cada uma com lista, `/nova` e `/[id]`, usando o mesmo padrão da 3b.
- **`CatalogList`** (`components/catalog-list.tsx`): lista padrão (cabeçalho, filtro de inativos, estado vazio, tabela, ações só para quem escreve). Cada página só declara as colunas e os textos.
- **Operações:** o formulário mostra só o campo da forma de cobrança escolhida (tempo padrão **ou** valor fixo) e limpa o outro ao trocar; o servidor e o banco continuam exigindo a consistência.
- **Perfis:** margem + impostos + taxas percentuais < 100% validado no formulário, no servidor e no banco; nada é presumido (campos de imposto e taxas vazios valem 0).
- **Despesas fixas mensais:** `monthlyOverheadTotal` (pricing-engine 0.2.0) soma as despesas indiretas **ativas**; `getMonthlyOverheadTotal` aplica isso com RLS. O total aparece em Despesas e em Perfis, e é o valor que a Fase 4 ratear por hora produtiva.

## Motor de precificação (Fase 4)

`packages/pricing-engine`: `validators/` (entrada com Zod, decimais em texto), `formulas/` (material, máquina, mão de obra, indiretos, falhas, preço), `calculators/` (`calculatePrice`, `evaluatePrice`, `applyDiscount`, `simulateBatches`), `rounding.ts` (todas as regras de arredondamento) e `types/`. Regras completas em `docs/pricing-rules.md`; verificação em `docs/pricing-reference-scenarios.md` e `reference/reference.py` (implementação independente). O motor ainda não é chamado pela interface (Fase 5).

## Calculadora: servidor (Fase 5a)

- **Pedido:** `calculationRequestSchema` (`features/calculator/schemas.ts`) recebe só **IDs e quantidades** (impressora, tempo, materiais e gramas, operações, extras, perfil, quantidades de lote, desconto). Qualquer outro campo, como um preço, é descartado.
- **Serviço** (`server/services/calculator`): carrega, dentro do RLS e filtrando por organização, apenas registros **ativos**; `buildEngineInput` (função pura) monta a entrada do motor com os valores **do banco**; chama `calculatePrice`, `simulateBatches` e `applyDiscount`; traduz os erros do motor para campos do formulário (`materials.0.grams`, `operations.1.minutes`, `printerId`, `discount.value`...).
- **Action** `calculateAction` (`server/actions/calculator.ts`): exige sessão e devolve `{ ok, data }` ou erros por campo. Qualquer papel pode calcular (é leitura). **Nada é gravado**: salvar como orçamento é a Fase 6.
- **Indiretos:** `monthlyFixedExpenses` = soma das despesas ativas, lida na mesma transação.
- **Tempo de impressão:** horas e minutos digitados viram horas decimais em texto com 10 casas (erro < 1e-10 h).

## Calculadora: tela (Fase 5b)

- **Rota:** `/app/precificar` (item "Precificar" no menu). A página carrega as opções ativas (impressoras FDM, materiais, operações, extras, perfis) e o total de despesas; se faltar impressora FDM, material ou perfil, mostra o que cadastrar (com links só para quem pode escrever).
- **Formulário** (`features/calculator/components`): seções 1 a 5 do prompt (peça, impressora e tempo, materiais, acabamentos e extras, configurações comerciais) com linhas repetíveis; a 6ª seção, o resultado, aparece na mesma página.
- **Conversão** (`form-values.ts`): textos pt-BR → pedido do servidor (`buildCalculationRequest`); `calculatorResolver` valida com o **mesmo schema do servidor** e os erros do servidor são mapeados de volta aos mesmos campos (`toFormPath`).
- **Resultado:** custo de fabricação, preço mínimo, preço sugerido, lucro estimado e margem efetiva; composição do custo (só linhas com valor), impostos e taxas, materiais por unidade, simulação por quantidade e desconto. **Nenhuma conta na interface:** recalcular e aplicar desconto reenviam o pedido ao servidor.
- **Resultado desatualizado:** se o formulário mudar depois do cálculo, aparece um aviso; o desconto sempre usa o pedido do último cálculo.

## Orçamentos (Fase 6a: banco e serviços)

- **Tabelas:** `customers`, `quotes`, `quote_versions`, `quote_items`, `quote_materials`, `quote_operations`, `quote_extras` (todas com `organization_id`, RLS e CHECK).
- **Versões imutáveis.** Salvar cria o orçamento (rascunho) com a versão 1; editar cria uma **nova versão**. Cada versão guarda o pedido da calculadora (IDs e quantidades), a **entrada exata do motor** (preços e parâmetros do momento), o resultado e a **versão do motor**, além das linhas normalizadas (`quote_items` e filhas). Reaplicar `calculatePrice` à entrada gravada reproduz o resultado gravado. Mudar materiais, impressoras, taxas ou perfis **não altera** orçamentos antigos.
- **Banco:** `authenticated` não tem UPDATE nem DELETE em versões e linhas, nem DELETE em orçamentos/clientes; em `quotes` só se atualizam colunas explícitas (número, organização e autor ficam fixos); a autoria exige `created_by_id = auth.uid()`; `final_unit_price >= minimum_unit_price` é CHECK; `decided_at` só existe em aprovado/rejeitado; FKs compostas `(organization_id, id)` impedem apontar para o pai de outra organização.
- **Serviço** (`server/services/quotes`): `saveQuote` (recalcula no servidor, preço final opcional nunca abaixo do mínimo), `addQuoteVersion` (só rascunho), `duplicateQuote` (copia o snapshot **sem recalcular**), `setQuoteStatus` (transições em `QUOTE_TRANSITIONS`), `updateQuoteDetails` (título e cliente, só rascunho), `listQuotes` (status, cliente, busca por título/cliente/número), `getQuote` (todas as versões e o detalhe de uma).
- **Numeração** sequencial por organização (trava advisory). **Clientes:** qualquer membro cria e edita.

## Segurança e ambiente

- Prisma 7 com adapter `pg`. Runtime usa `DATABASE_URL` (pooler); Prisma CLI usa `DIRECT_URL` (`prisma.config.ts`).
- Valores monetários: `Decimal.js` no motor e `NUMERIC` no banco (Fases 3–4).
- Cabeçalhos de segurança básicos em `next.config.ts`; CSP na Fase 7.
- Variáveis validadas com Zod (`lib/env`), sem expor valores em mensagens de erro.
