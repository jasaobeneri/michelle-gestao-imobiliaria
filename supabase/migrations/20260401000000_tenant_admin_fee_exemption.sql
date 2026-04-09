-- ─────────────────────────────────────────────────────────────────────────────
-- Migration: 20260401000000_tenant_admin_fee_exemption.sql
-- Objetivo: Adicionar coluna para isenção de taxa de administração por inquilino.
-- ─────────────────────────────────────────────────────────────────────────────

-- Adicionar coluna na tabela de inquilinos (is_free_from_admin_fee)
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS is_free_from_admin_fee BOOLEAN DEFAULT false;
