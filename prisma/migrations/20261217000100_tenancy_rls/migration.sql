-- Isolamento entre organizações (RLS) — escrito à mão; o Prisma não gera RLS.
--
-- Modelo de acesso:
--   * A aplicação conecta como dono das tabelas (role postgres no Supabase), que ignora RLS. Esse
--     acesso "privilegiado" é usado SOMENTE para provisionar contas (server/repositories/account.ts).
--   * Todo o resto roda via withTenant() (server/db/tenant.ts): dentro de uma transação, assume a
--     role `authenticated` e define o usuário em request.jwt.claims. Assim as políticas abaixo valem
--     também para as consultas do Prisma, não apenas para a API REST do Supabase.
--   * anon não recebe nenhum privilégio.

-- Compatibilidade com PostgreSQL puro (CI e shadow database): no Supabase estes objetos já existem
-- e este bloco não cria nada.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    CREATE SCHEMA auth;
  END IF;
  IF to_regprocedure('auth.uid()') IS NULL THEN
    CREATE FUNCTION auth.uid() RETURNS uuid
    LANGUAGE sql STABLE
    AS $fn$
      SELECT (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
    $fn$;
    GRANT USAGE ON SCHEMA auth TO authenticated, anon;
    GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated, anon;
  END IF;
END
$$;

-- Explícito para não depender do estado do schema public (no Supabase já é concedido).
GRANT USAGE ON SCHEMA public TO authenticated;

-- Integridade com o Supabase Auth: remover o usuário de auth.users remove o perfil.
DO $$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_id_auth_users_fkey
      FOREIGN KEY (id) REFERENCES auth.users (id) ON DELETE CASCADE;
  END IF;
END
$$;

-- Funções auxiliares em schema próprio (não exposto pela API REST do Supabase).
-- SECURITY DEFINER evita recursão de RLS ao consultar organization_members.
CREATE SCHEMA IF NOT EXISTS app;
GRANT USAGE ON SCHEMA app TO authenticated;

CREATE FUNCTION app.current_org_ids() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
$$;

CREATE FUNCTION app.has_org_role(org uuid, roles public.organization_role[]) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members
    WHERE organization_id = org AND user_id = auth.uid() AND role = ANY (roles)
  )
$$;

REVOKE ALL ON FUNCTION app.current_org_ids() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.has_org_role(uuid, public.organization_role[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.current_org_ids() TO authenticated;
GRANT EXECUTE ON FUNCTION app.has_org_role(uuid, public.organization_role[]) TO authenticated;

-- Tabelas novas em public não devem herdar GRANTs automáticos para anon/authenticated (padrão do Supabase).
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.organizations, public.users, public.organization_members FROM anon, authenticated;
GRANT SELECT ON public.organizations, public.users, public.organization_members TO authenticated;
GRANT UPDATE (name, updated_at) ON public.organizations TO authenticated;
GRANT UPDATE (name, updated_at) ON public.users TO authenticated;

-- organizations: ver as próprias; renomear somente OWNER/ADMIN. Sem INSERT/DELETE para usuários.
CREATE POLICY organizations_select ON public.organizations
  FOR SELECT TO authenticated
  USING (id IN (SELECT app.current_org_ids()));

CREATE POLICY organizations_update ON public.organizations
  FOR UPDATE TO authenticated
  USING (app.has_org_role(id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]))
  WITH CHECK (app.has_org_role(id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]));

-- users: o próprio perfil e os de quem compartilha organização.
CREATE POLICY users_select ON public.users
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR id IN (
      SELECT user_id FROM public.organization_members
      WHERE organization_id IN (SELECT app.current_org_ids())
    )
  );

CREATE POLICY users_update ON public.users
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- organization_members: somente leitura dos membros das próprias organizações.
-- Convites e mudança de papéis não existem no MVP; INSERT/UPDATE/DELETE ficam negados.
CREATE POLICY organization_members_select ON public.organization_members
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));
