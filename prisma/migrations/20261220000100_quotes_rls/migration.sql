-- Clientes e orçamentos: integridade (CHECK) e isolamento por organização (RLS). Escrito à mão.
--
-- Modelo de acesso (qualquer MEMBER trabalha com orçamentos e clientes; cadastros de preço seguem restritos):
--   * SELECT: qualquer membro da organização.
--   * INSERT: qualquer membro; criado_por precisa ser o próprio usuário autenticado (não dá para forjar autoria).
--   * UPDATE: somente customers e quotes, em colunas explícitas. Versões e linhas de snapshot são IMUTÁVEIS:
--     nenhum UPDATE e nenhum DELETE para usuários (nem existe GRANT).
--   * As chaves estrangeiras compostas (organization_id + id) impedem que uma linha aponte para o pai de outra organização.

ALTER TABLE public.customers ADD CONSTRAINT customers_name_length_check CHECK (char_length(btrim(name)) BETWEEN 1 AND 120);
ALTER TABLE public.quotes ADD CONSTRAINT quotes_title_length_check CHECK (char_length(btrim(title)) BETWEEN 1 AND 160);
ALTER TABLE public.quotes ADD CONSTRAINT quotes_number_check CHECK (number > 0);
ALTER TABLE public.quotes ADD CONSTRAINT quotes_current_version_check CHECK (current_version > 0);
ALTER TABLE public.quotes ADD CONSTRAINT quotes_decided_at_check CHECK ((status IN ('APPROVED', 'REJECTED')) = (decided_at IS NOT NULL));

ALTER TABLE public.quote_versions ADD CONSTRAINT quote_versions_version_number_check CHECK (version_number > 0);
ALTER TABLE public.quote_versions ADD CONSTRAINT quote_versions_quantity_check CHECK (quantity > 0);
ALTER TABLE public.quote_versions ADD CONSTRAINT quote_versions_engine_version_check CHECK (char_length(btrim(engine_version)) > 0);
ALTER TABLE public.quote_versions ADD CONSTRAINT quote_versions_amounts_check CHECK (
  total_cost >= 0 AND minimum_unit_price >= 0 AND suggested_unit_price >= 0 AND suggested_total_price >= 0
  AND final_unit_price >= 0 AND final_total_price >= 0
);
-- O preço final NUNCA pode ficar abaixo do mínimo calculado.
ALTER TABLE public.quote_versions ADD CONSTRAINT quote_versions_final_not_below_minimum_check CHECK (final_unit_price >= minimum_unit_price);

ALTER TABLE public.quote_items ADD CONSTRAINT quote_items_values_check CHECK (position >= 0 AND quantity > 0 AND print_time_hours > 0);
ALTER TABLE public.quote_materials ADD CONSTRAINT quote_materials_values_check CHECK (position >= 0 AND grams_per_unit > 0 AND cost_per_gram >= 0 AND waste_factor >= 1 AND cost_per_unit >= 0);
ALTER TABLE public.quote_operations ADD CONSTRAINT quote_operations_billing_check CHECK (
  position >= 0 AND (
    (billing = 'TIME' AND minutes IS NOT NULL AND minutes > 0 AND amount IS NULL)
    OR (billing = 'FIXED' AND amount IS NOT NULL AND amount >= 0 AND minutes IS NULL)
  )
);
ALTER TABLE public.quote_extras ADD CONSTRAINT quote_extras_values_check CHECK (position >= 0 AND quantity > 0 AND unit_price >= 0 AND scope IN ('JOB', 'UNIT'));

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.customers FROM anon, authenticated;
GRANT SELECT, INSERT ON public.customers TO authenticated;
GRANT UPDATE (name, email, phone, notes, status, updated_at) ON public.customers TO authenticated;

CREATE POLICY customers_select ON public.customers
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY customers_insert ON public.customers
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY customers_update ON public.customers
  FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()))
  WITH CHECK (organization_id IN (SELECT app.current_org_ids()));

ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.quotes FROM anon, authenticated;
GRANT SELECT, INSERT ON public.quotes TO authenticated;
GRANT UPDATE (title, customer_id, status, current_version, sent_at, decided_at, updated_at) ON public.quotes TO authenticated;

CREATE POLICY quotes_select ON public.quotes
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY quotes_insert ON public.quotes
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT app.current_org_ids())
    AND created_by_id = auth.uid());

CREATE POLICY quotes_update ON public.quotes
  FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()))
  WITH CHECK (organization_id IN (SELECT app.current_org_ids()));

ALTER TABLE public.quote_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.quote_versions FROM anon, authenticated;
GRANT SELECT, INSERT ON public.quote_versions TO authenticated;

CREATE POLICY quote_versions_select ON public.quote_versions
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY quote_versions_insert ON public.quote_versions
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT app.current_org_ids())
    AND created_by_id = auth.uid());

ALTER TABLE public.quote_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.quote_items FROM anon, authenticated;
GRANT SELECT, INSERT ON public.quote_items TO authenticated;

CREATE POLICY quote_items_select ON public.quote_items
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY quote_items_insert ON public.quote_items
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT app.current_org_ids()));

ALTER TABLE public.quote_materials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.quote_materials FROM anon, authenticated;
GRANT SELECT, INSERT ON public.quote_materials TO authenticated;

CREATE POLICY quote_materials_select ON public.quote_materials
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY quote_materials_insert ON public.quote_materials
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT app.current_org_ids()));

ALTER TABLE public.quote_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.quote_operations FROM anon, authenticated;
GRANT SELECT, INSERT ON public.quote_operations TO authenticated;

CREATE POLICY quote_operations_select ON public.quote_operations
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY quote_operations_insert ON public.quote_operations
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT app.current_org_ids()));

ALTER TABLE public.quote_extras ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.quote_extras FROM anon, authenticated;
GRANT SELECT, INSERT ON public.quote_extras TO authenticated;

CREATE POLICY quote_extras_select ON public.quote_extras
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY quote_extras_insert ON public.quote_extras
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT app.current_org_ids()));

