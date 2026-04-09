-- ─────────────────────────────────────────────────────────────────────────────
-- Migration: 20260331000001_financial_fields.sql
-- Objetivo: Adicionar colunas necessárias para reajuste de aluguel,
-- parcelamento de taxas e detalhamento de recibos.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Tabela de Imóveis (Reajuste)
ALTER TABLE properties ADD COLUMN IF NOT EXISTS adjusted_rent_value NUMERIC;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS last_adjustment_date DATE;

-- 2. Tabela de Proprietários (Parcelamento de Taxa)
ALTER TABLE owners ADD COLUMN IF NOT EXISTS split_contract_fee BOOLEAN DEFAULT false;

-- 3. Tabela de Recibos (Campos de Detalhes e Status)
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS property_address TEXT;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS competence TEXT;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS commission NUMERIC;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS net_value NUMERIC;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Emitido';
