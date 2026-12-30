# Configuração do Supabase e validação manual da autenticação

## 1. Projeto e variáveis

1. Crie o projeto no Supabase e copie para `apps/web/.env.local` (modelo em `apps/web/.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, a chave pública em `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `DATABASE_URL` (pooler, porta 6543) e `DIRECT_URL` (conexão direta). Defina `NEXT_PUBLIC_APP_URL=http://localhost:3000`.
2. **Não use a chave `service_role`** em lugar nenhum deste projeto.
3. Aplique o schema: `pnpm exec prisma migrate deploy`.

## 2. Painel do Supabase (Authentication)

- **URL Configuration:** Site URL = `NEXT_PUBLIC_APP_URL`. Em Redirect URLs, adicione `http://localhost:3000/auth/callback` (e o domínio de produção, com `/auth/callback`). Sem isso os links de e-mail são rejeitados.
- **Providers > Email:** mantenha **Confirm email ligado**. Desligado, o cadastro passa a revelar e-mails já cadastrados e o usuário entra sem confirmar.
- **Password:** comprimento mínimo 8 (igual ao formulário).
- **SMTP:** o envio padrão do Supabase tem limite baixo de e-mails por hora; em produção configure SMTP próprio.
- Os modelos de e-mail padrão funcionam (fluxo PKCE com `code`). Limitação: o link precisa ser aberto no **mesmo navegador** em que o cadastro/recuperação foi iniciado.

## 3. Roteiro de validação manual (nada disto foi testado contra um Supabase real)

1. `pnpm dev`, abra `/cadastrar`, crie a conta A. Deve aparecer "Enviamos um link de confirmação".
2. Abra o e-mail e clique no link: deve cair em `/app` logado, mostrando "Olá, <nome>" e o nome da organização.
3. No banco: 1 linha em `users`, 1 em `organizations`, 1 em `organization_members` com `role = OWNER`.
4. Clique em **Sair**: volta a `/entrar`. Acessar `/app` redireciona para `/entrar?next=%2Fapp`.
5. Entre com a senha errada: "E-mail ou senha incorretos." Com a correta: `/app`.
6. Logado, abra `/entrar` e `/cadastrar`: redirecionam para `/app`.
7. `/recuperar-senha` com o e-mail de A: mensagem neutra; chega o e-mail; o link abre `/redefinir-senha`; salve a nova senha e entre com ela.
8. Repita o passo 7 com um e-mail inexistente: **mesma** mensagem, nenhum e-mail enviado.
9. Cadastre de novo o e-mail de A: mesma mensagem do passo 1, sem duplicar organização.
10. Crie a conta B (outro e-mail): em `/app` aparece apenas a organização de B.
11. Abra `/auth/callback?code=x&next=//evil.com`: cai em `/entrar?erro=link_invalido`, nunca em outro domínio.

## 4. Validação manual dos cadastros (Fase 3b)

Com `prisma migrate deploy` aplicado e logado como a conta A (OWNER):

1. Menu **Impressoras** → estado vazio → **Cadastrar impressora**: nome "Ender 3", valor `1.800,50`, vida útil `5000`, potência `150`. Deve voltar à lista mostrando "R$ 1.800,50", "5.000 h", "150 W".
2. Tente valor `1.800` (sem vírgula): deve pedir para reescrever (ambíguo). Tente custo de manutenção sem o intervalo: deve exigir o intervalo.
3. **Editar** a impressora, esvazie o fabricante e salve; **Desativar**: some da lista; **Mostrar inativas** → aparece; **Reativar**.
4. **Materiais**: "PLA Branco", preço `89,90`, peso `1` kg. A lista deve mostrar **R$ 0,0899/g**. Repita com `50` e `500` g: R$ 0,10/g.
5. Entre com a conta B: as listas de A não aparecem. Abra a URL de edição de um registro de A: deve dar "não encontrado".
6. No banco, mude o papel de um usuário para MEMBER (`organization_members.role`): ele deve ver as listas sem botões, e `/app/impressoras/nova` deve redirecionar para a lista.

## 5. Validação manual dos demais cadastros (Fase 3c)

Logado como OWNER da conta A:

1. **Despesas:** cadastre "Aluguel" `500,00`, "Internet" `89,90`, "Software" `120,10`. O total deve ser **R$ 710,00**. Desative "Software": **R$ 589,90**. Em **Perfis** o aviso no topo mostra o mesmo total.
2. **Extras:** "Parafuso M3", categoria Parafuso, un, preço `0,1234`: a lista mostra "R$ 0,1234 / un". Teste `0,12345` (deve recusar).
3. **Operações:** "Lixamento" por tempo, `15` min; "Embalagem" valor fixo `5,00`. Troque a forma de cobrança no formulário: o campo muda e o outro vem vazio.
4. **Perfis:** margem `40`, mão de obra `30,00`, energia `0,95`, `160` horas; deixe impostos e taxas vazios (valem 0%). Depois tente margem `60`, impostos `30`, marketplace `5`, pagamento `5`: deve recusar (soma ≥ 100%).
5. Com a conta B, nenhuma dessas listas aparece; com um MEMBER, as listas aparecem sem botões de ação.

## 6. Validação manual da calculadora (Fase 5b): reproduza o cenário B à mão

Cadastre (valores em pt-BR):

- **Impressora** FDM "Máquina B": compra `3.000,00`, vida útil `10000`, potência `250`, sem manutenção.
- **Materiais:** "PLA B" (PLA, `120,00`, `1` kg, desperdício `5`) e "PETG B" (PETG, `80,00`, `500` g, desperdício `10`).
- **Operações:** Preparação (por tempo, `30`), Remover da mesa (por tempo, `6`), Lixamento (por tempo, `12`), Embalagem (valor fixo, `2,50`).
- **Extras:** Parafuso (`0,25`, un) e Caixa de envio (`3,50`, un).
- **Despesas:** "Aluguel" `800,00`.
- **Perfil:** margem `25`, falha `10`, mão de obra `30,00`, energia `1,00`, `160` h, impostos `6`, marketplace `12`, pagamento `2`, taxa fixa `3,00`.

Em **Precificar**: quantidade `1`, 4 h; materiais PLA B `40` g e PETG B `10` g (marque "perda já incluída" no PETG); operações Preparação (uma vez no pedido), Remover da mesa (a cada tentativa), Lixamento e Embalagem (por unidade); extras Parafuso `4` (por unidade) e Caixa `1` (uma vez no pedido); simular `1, 5, 10`.

Esperado: **custo R$ 63,38**, **mínimo R$ 82,98**, **sugerido R$ 120,70**, lucro **R$ 30,19**, margem **25,01%**; simulação: sugerido **120,70 / 89,42 / 85,51** por unidade. Desconto 10% → R$ 108,63 (lucro 20,52); 40% → limitado ao mínimo R$ 82,98.

## 7. Orçamentos (Fase 6a): migrações

O `prisma migrate deploy` passa a aplicar também `quotes_tables` e `quotes_rls` (6 migrações no total). Não há tela ainda (Fase 6b); a validação é feita pelos testes de integração (`TEST_DATABASE_URL`).
