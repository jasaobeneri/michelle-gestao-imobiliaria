-- ─────────────────────────────────────────────────────────────────────────────
-- Migration: 20261229000000_advanced_features.sql
-- Objetivo:
-- 1. Chave PIX da imobiliária em app_settings
-- 2. Abatimentos de manutenção/despesas no repasse (payments)
-- 3. Tabela de Leads e Captação de Imóveis (leads)
-- 4. Tabela de Checklist de Vistorias de Entrada e Saída (inspections)
-- 5. Políticas de upload no bucket Fotos do Supabase Storage
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Chave PIX nas configurações da imobiliária
ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS pix_key TEXT DEFAULT '';

-- 2. Despesas e manutenções descontadas no repasse
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS maintenance_deductions JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS maintenance_total NUMERIC DEFAULT 0;

-- 3. Leads e Captação de Imóveis
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('Interesse', 'Captacao')),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT DEFAULT '',
  property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL,
  property_title TEXT DEFAULT '',
  offered_purpose TEXT DEFAULT '',
  offered_type TEXT DEFAULT '',
  offered_neighborhood TEXT DEFAULT '',
  offered_value NUMERIC,
  preferred_visit TEXT DEFAULT '',
  message TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Novo' CHECK (status IN ('Novo', 'Em Atendimento', 'Convertido', 'Arquivado')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_status_created ON public.leads (status, created_at DESC);

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can submit leads" ON public.leads;
CREATE POLICY "Public can submit leads"
  ON public.leads FOR INSERT TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated full access on leads" ON public.leads;
CREATE POLICY "Authenticated full access on leads"
  ON public.leads FOR ALL TO authenticated
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- 4. Checklist de Vistorias (Entrada e Saída)
CREATE TABLE IF NOT EXISTS public.inspections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id UUID REFERENCES public.contracts(id) ON DELETE CASCADE,
  property_id UUID REFERENCES public.properties(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('Entrada', 'Saída')),
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  keys_count INTEGER DEFAULT 1,
  electricity_meter TEXT DEFAULT '',
  water_meter TEXT DEFAULT '',
  gas_meter TEXT DEFAULT '',
  rooms JSONB DEFAULT '[]'::jsonb,
  photos TEXT[] DEFAULT '{}',
  general_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inspections_contract ON public.inspections (contract_id);

ALTER TABLE public.inspections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated full access on inspections" ON public.inspections;
CREATE POLICY "Authenticated full access on inspections"
  ON public.inspections FOR ALL TO authenticated
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- 5. Políticas de Storage para o bucket Fotos (caso ainda não existam)
INSERT INTO storage.buckets (id, name, public)
VALUES ('Fotos', 'Fotos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read access on Fotos" ON storage.objects;
CREATE POLICY "Public read access on Fotos"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'Fotos');

DROP POLICY IF EXISTS "Authenticated upload access on Fotos" ON storage.objects;
CREATE POLICY "Authenticated upload access on Fotos"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'Fotos');

DROP POLICY IF EXISTS "Authenticated delete access on Fotos" ON storage.objects;
CREATE POLICY "Authenticated delete access on Fotos"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'Fotos');
