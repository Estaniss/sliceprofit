-- Cadastros: integridade (CHECK) e isolamento por organização (RLS). Escrito à mão.
--
-- Regras de acesso (mesmo modelo da migração tenancy_rls):
--   * SELECT: qualquer membro da organização.
--   * INSERT/UPDATE: somente OWNER e ADMIN. MEMBER apenas lê.
--   * UPDATE em colunas explícitas: organization_id e created_at nunca mudam.
--   * Sem DELETE para usuários: registros são desativados (status), nunca apagados.

-- printers
ALTER TABLE public.printers ADD CONSTRAINT printers_name_length_check CHECK (char_length(btrim(name)) BETWEEN 1 AND 120);
ALTER TABLE public.printers ADD CONSTRAINT printers_rule_1_check CHECK (purchase_price >= 0);
ALTER TABLE public.printers ADD CONSTRAINT printers_rule_2_check CHECK (lifespan_hours > 0);
ALTER TABLE public.printers ADD CONSTRAINT printers_rule_3_check CHECK (average_power_watts > 0);
ALTER TABLE public.printers ADD CONSTRAINT printers_rule_4_check CHECK (maintenance_cost >= 0);
ALTER TABLE public.printers ADD CONSTRAINT printers_rule_5_check CHECK (maintenance_interval_hours IS NULL OR maintenance_interval_hours > 0);
ALTER TABLE public.printers ADD CONSTRAINT printers_rule_6_check CHECK (maintenance_cost = 0 OR maintenance_interval_hours IS NOT NULL);
ALTER TABLE public.printers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.printers FROM anon, authenticated;
GRANT SELECT, INSERT ON public.printers TO authenticated;
GRANT UPDATE (name, manufacturer, model, technology, purchase_price, lifespan_hours, average_power_watts, maintenance_cost, maintenance_interval_hours, status, updated_at) ON public.printers TO authenticated;

CREATE POLICY printers_select ON public.printers
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY printers_insert ON public.printers
  FOR INSERT TO authenticated
  WITH CHECK (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]));

CREATE POLICY printers_update ON public.printers
  FOR UPDATE TO authenticated
  USING (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]))
  WITH CHECK (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]));

-- materials
ALTER TABLE public.materials ADD CONSTRAINT materials_name_length_check CHECK (char_length(btrim(name)) BETWEEN 1 AND 120);
ALTER TABLE public.materials ADD CONSTRAINT materials_rule_1_check CHECK (purchase_price >= 0);
ALTER TABLE public.materials ADD CONSTRAINT materials_rule_2_check CHECK (net_weight > 0);
ALTER TABLE public.materials ADD CONSTRAINT materials_rule_3_check CHECK (density IS NULL OR density > 0);
ALTER TABLE public.materials ADD CONSTRAINT materials_rule_4_check CHECK (waste_rate_pct >= 0 AND waste_rate_pct < 100);
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.materials FROM anon, authenticated;
GRANT SELECT, INSERT ON public.materials TO authenticated;
GRANT UPDATE (name, manufacturer, type, color, purchase_price, net_weight, weight_unit, density, waste_rate_pct, status, updated_at) ON public.materials TO authenticated;

CREATE POLICY materials_select ON public.materials
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY materials_insert ON public.materials
  FOR INSERT TO authenticated
  WITH CHECK (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]));

CREATE POLICY materials_update ON public.materials
  FOR UPDATE TO authenticated
  USING (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]))
  WITH CHECK (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]));

-- extra_items
ALTER TABLE public.extra_items ADD CONSTRAINT extra_items_name_length_check CHECK (char_length(btrim(name)) BETWEEN 1 AND 120);
ALTER TABLE public.extra_items ADD CONSTRAINT extra_items_rule_1_check CHECK (unit_price >= 0);
ALTER TABLE public.extra_items ADD CONSTRAINT extra_items_rule_2_check CHECK (char_length(btrim(unit_label)) BETWEEN 1 AND 20);
ALTER TABLE public.extra_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.extra_items FROM anon, authenticated;
GRANT SELECT, INSERT ON public.extra_items TO authenticated;
GRANT UPDATE (name, category, unit_label, unit_price, status, updated_at) ON public.extra_items TO authenticated;

CREATE POLICY extra_items_select ON public.extra_items
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY extra_items_insert ON public.extra_items
  FOR INSERT TO authenticated
  WITH CHECK (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]));

CREATE POLICY extra_items_update ON public.extra_items
  FOR UPDATE TO authenticated
  USING (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]))
  WITH CHECK (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]));

-- labor_operations
ALTER TABLE public.labor_operations ADD CONSTRAINT labor_operations_name_length_check CHECK (char_length(btrim(name)) BETWEEN 1 AND 120);
ALTER TABLE public.labor_operations ADD CONSTRAINT labor_operations_rule_1_check CHECK ((billing_type = 'TIME' AND default_minutes IS NOT NULL AND default_minutes > 0 AND fixed_price IS NULL) OR (billing_type = 'FIXED' AND fixed_price IS NOT NULL AND fixed_price >= 0 AND default_minutes IS NULL));
ALTER TABLE public.labor_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.labor_operations FROM anon, authenticated;
GRANT SELECT, INSERT ON public.labor_operations TO authenticated;
GRANT UPDATE (name, kind, billing_type, default_minutes, fixed_price, status, updated_at) ON public.labor_operations TO authenticated;

CREATE POLICY labor_operations_select ON public.labor_operations
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY labor_operations_insert ON public.labor_operations
  FOR INSERT TO authenticated
  WITH CHECK (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]));

CREATE POLICY labor_operations_update ON public.labor_operations
  FOR UPDATE TO authenticated
  USING (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]))
  WITH CHECK (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]));

-- pricing_profiles
ALTER TABLE public.pricing_profiles ADD CONSTRAINT pricing_profiles_name_length_check CHECK (char_length(btrim(name)) BETWEEN 1 AND 120);
ALTER TABLE public.pricing_profiles ADD CONSTRAINT pricing_profiles_rule_1_check CHECK (profit_margin_pct >= 0);
ALTER TABLE public.pricing_profiles ADD CONSTRAINT pricing_profiles_rule_2_check CHECK (failure_rate_pct >= 0 AND failure_rate_pct < 100);
ALTER TABLE public.pricing_profiles ADD CONSTRAINT pricing_profiles_rule_3_check CHECK (labor_hourly_rate >= 0);
ALTER TABLE public.pricing_profiles ADD CONSTRAINT pricing_profiles_rule_4_check CHECK (energy_tariff_kwh >= 0);
ALTER TABLE public.pricing_profiles ADD CONSTRAINT pricing_profiles_rule_5_check CHECK (productive_hours_per_month > 0 AND productive_hours_per_month <= 744);
ALTER TABLE public.pricing_profiles ADD CONSTRAINT pricing_profiles_rule_6_check CHECK (tax_pct >= 0);
ALTER TABLE public.pricing_profiles ADD CONSTRAINT pricing_profiles_rule_7_check CHECK (marketplace_fee_pct >= 0);
ALTER TABLE public.pricing_profiles ADD CONSTRAINT pricing_profiles_rule_8_check CHECK (payment_fee_pct >= 0);
ALTER TABLE public.pricing_profiles ADD CONSTRAINT pricing_profiles_rule_9_check CHECK (fixed_fee_per_transaction >= 0);
ALTER TABLE public.pricing_profiles ADD CONSTRAINT pricing_profiles_rule_10_check CHECK (profit_margin_pct + tax_pct + marketplace_fee_pct + payment_fee_pct < 100);
ALTER TABLE public.pricing_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pricing_profiles FROM anon, authenticated;
GRANT SELECT, INSERT ON public.pricing_profiles TO authenticated;
GRANT UPDATE (name, profit_margin_pct, failure_rate_pct, labor_hourly_rate, energy_tariff_kwh, productive_hours_per_month, tax_pct, marketplace_fee_pct, payment_fee_pct, fixed_fee_per_transaction, status, updated_at) ON public.pricing_profiles TO authenticated;

CREATE POLICY pricing_profiles_select ON public.pricing_profiles
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY pricing_profiles_insert ON public.pricing_profiles
  FOR INSERT TO authenticated
  WITH CHECK (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]));

CREATE POLICY pricing_profiles_update ON public.pricing_profiles
  FOR UPDATE TO authenticated
  USING (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]))
  WITH CHECK (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]));

-- overhead_expenses
ALTER TABLE public.overhead_expenses ADD CONSTRAINT overhead_expenses_name_length_check CHECK (char_length(btrim(name)) BETWEEN 1 AND 120);
ALTER TABLE public.overhead_expenses ADD CONSTRAINT overhead_expenses_rule_1_check CHECK (monthly_amount >= 0);
ALTER TABLE public.overhead_expenses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.overhead_expenses FROM anon, authenticated;
GRANT SELECT, INSERT ON public.overhead_expenses TO authenticated;
GRANT UPDATE (name, monthly_amount, status, updated_at) ON public.overhead_expenses TO authenticated;

CREATE POLICY overhead_expenses_select ON public.overhead_expenses
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT app.current_org_ids()));

CREATE POLICY overhead_expenses_insert ON public.overhead_expenses
  FOR INSERT TO authenticated
  WITH CHECK (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]));

CREATE POLICY overhead_expenses_update ON public.overhead_expenses
  FOR UPDATE TO authenticated
  USING (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]))
  WITH CHECK (app.has_org_role(organization_id, ARRAY['OWNER', 'ADMIN']::public.organization_role[]));
