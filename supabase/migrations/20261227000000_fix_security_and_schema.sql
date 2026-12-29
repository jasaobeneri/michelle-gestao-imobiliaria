-- ─────────────────────────────────────────────────────────────────────────────
-- Migration: 20261227000000_fix_security_and_schema.sql
-- Objetivo:
-- 1. Corrigir nomes de colunas em snake_case na tabela tenants
-- 2. Tornar colunas opcionais no frontend anuláveis no banco
-- 3. Criar índices de performance nas chaves estrangeiras e filtros públicos
-- 4. Restringir políticas RLS de tabelas sensíveis apenas a usuários autenticados
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Normalização de colunas snake_case em tenants
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS is_free_from_contract_fee BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS guarantor_name TEXT,
  ADD COLUMN IF NOT EXISTS guarantor_phone TEXT,
  ADD COLUMN IF NOT EXISTS guarantee_value NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS marital_status TEXT,
  ADD COLUMN IF NOT EXISTS guarantee_type TEXT;

-- Migra valores caso colunas legadas sem underscore tenham sido criadas anteriormente
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tenants' AND column_name = 'is_free_from_admin_fee') THEN
    EXECUTE 'UPDATE public.tenants SET is_free_from_contract_fee = COALESCE(is_free_from_contract_fee, is_free_from_admin_fee)';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tenants' AND column_name = 'guarantorname') THEN
    EXECUTE 'UPDATE public.tenants SET guarantor_name = COALESCE(guarantor_name, guarantorname)';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tenants' AND column_name = 'guarantorphone') THEN
    EXECUTE 'UPDATE public.tenants SET guarantor_phone = COALESCE(guarantor_phone, guarantorphone)';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tenants' AND column_name = 'guaranteevalue') THEN
    EXECUTE 'UPDATE public.tenants SET guarantee_value = COALESCE(guarantee_value, guaranteevalue)';
  END IF;
END $$;

-- 2. Campos opcionais nos formulários não devem falhar com NOT NULL
ALTER TABLE public.owners ALTER COLUMN email DROP NOT NULL;
ALTER TABLE public.tenants ALTER COLUMN email DROP NOT NULL;
ALTER TABLE public.properties ALTER COLUMN zip_code DROP NOT NULL;
ALTER TABLE public.contracts ALTER COLUMN adjustment_index DROP NOT NULL;
ALTER TABLE public.contracts ALTER COLUMN guarantee_type DROP NOT NULL;

-- 3. Índices de performance
CREATE INDEX IF NOT EXISTS idx_properties_public_available ON public.properties (is_public, status);
CREATE INDEX IF NOT EXISTS idx_properties_owner_id ON public.properties (owner_id);
CREATE INDEX IF NOT EXISTS idx_tenants_property_id ON public.tenants (property_id);
CREATE INDEX IF NOT EXISTS idx_contracts_property_id ON public.contracts (property_id);
CREATE INDEX IF NOT EXISTS idx_contracts_tenant_id ON public.contracts (tenant_id);
CREATE INDEX IF NOT EXISTS idx_payments_contract_competence ON public.payments (contract_id, competence);
CREATE INDEX IF NOT EXISTS idx_receipts_date ON public.receipts (date DESC);

-- 4. Endurecimento de RLS (bloqueia acesso anônimo a dados privados)
DROP POLICY IF EXISTS "Allow all access to authenticated users" ON public.owners;
DROP POLICY IF EXISTS "Allow all access to authenticated users" ON public.tenants;
DROP POLICY IF EXISTS "Allow all access to authenticated users" ON public.properties;
DROP POLICY IF EXISTS "Allow all access to authenticated users" ON public.contracts;
DROP POLICY IF EXISTS "Allow all access to authenticated users" ON public.payments;
DROP POLICY IF EXISTS "Allow all access to authenticated users" ON public.receipts;
DROP POLICY IF EXISTS "Allow all access to authenticated users" ON public.admin_users;

CREATE POLICY "Authenticated full access on owners"
  ON public.owners FOR ALL TO authenticated
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated full access on tenants"
  ON public.tenants FOR ALL TO authenticated
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated full access on properties"
  ON public.properties FOR ALL TO authenticated
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated full access on contracts"
  ON public.contracts FOR ALL TO authenticated
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated full access on payments"
  ON public.payments FOR ALL TO authenticated
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated full access on receipts"
  ON public.receipts FOR ALL TO authenticated
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated full access on admin_users"
  ON public.admin_users FOR ALL TO authenticated
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'admin_users' AND column_name = 'password'
  ) THEN
    EXECUTE 'ALTER TABLE public.admin_users ALTER COLUMN password DROP NOT NULL';
  END IF;
END $$;

-- Garante leitura pública apenas dos imóveis marcados como públicos
DROP POLICY IF EXISTS "Allow public read access to public properties" ON public.properties;
CREATE POLICY "Allow public read access to public properties"
  ON public.properties FOR SELECT TO anon, authenticated
  USING (is_public = true);
