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
