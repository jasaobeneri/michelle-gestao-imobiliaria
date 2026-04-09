-- ─────────────────────────────────────────────────────────────────────────────
-- Migration: 20260401000001_receipt_names.sql
-- Objetivo: Adicionar colunas owner_name e tenant_name na tabela de recibos.
-- ─────────────────────────────────────────────────────────────────────────────

-- Adicionar colunas na tabela de recibos (owner_name e tenant_name)
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS owner_name TEXT;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS tenant_name TEXT;
