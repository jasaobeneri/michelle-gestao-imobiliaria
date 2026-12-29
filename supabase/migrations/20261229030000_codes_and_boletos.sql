-- ─────────────────────────────────────────────────────────────────────────────
-- Migration: 20261229030000_codes_and_boletos.sql
-- 1. Adiciona código interno próprio do imóvel (ex: 026.01, 026.02) e campos de condomínio
-- 2. Adiciona coluna JSONB boleto_details em payments para armazenar dados do boleto emitido
-- 3. Garante colunas auxiliares na tabela receipts
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS code TEXT,
  ADD COLUMN IF NOT EXISTS complement TEXT,
  ADD COLUMN IF NOT EXISTS block TEXT,
  ADD COLUMN IF NOT EXISTS condo_name TEXT;

CREATE INDEX IF NOT EXISTS idx_properties_code ON public.properties (code);

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS boleto_details JSONB;

ALTER TABLE public.receipts
  ADD COLUMN IF NOT EXISTS property_address TEXT,
  ADD COLUMN IF NOT EXISTS competence TEXT,
  ADD COLUMN IF NOT EXISTS commission NUMERIC,
  ADD COLUMN IF NOT EXISTS net_value NUMERIC,
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Emitido',
  ADD COLUMN IF NOT EXISTS owner_name TEXT,
  ADD COLUMN IF NOT EXISTS tenant_name TEXT;
