-- ─────────────────────────────────────────────────────────────────────────────
-- Migration: 20261229020000_property_complement_condo.sql
-- Adiciona campos de Complemento (todos os imóveis) e Bloco / Nome do Condomínio
-- (utilizados especialmente em Apartamentos).
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS complement TEXT,
  ADD COLUMN IF NOT EXISTS block TEXT,
  ADD COLUMN IF NOT EXISTS condo_name TEXT;
