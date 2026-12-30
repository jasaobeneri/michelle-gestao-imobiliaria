-- Migration: Isenção de taxa de contrato e repasse de encargos no Proprietário + Chave PIX padrão
ALTER TABLE public.owners
  ADD COLUMN IF NOT EXISTS is_free_from_contract_fee BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS repass_charges JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS pix_key TEXT DEFAULT '922.419.050-20';

UPDATE public.app_settings
SET pix_key = '922.419.050-20'
WHERE pix_key IS NULL OR BTRIM(pix_key) = '';
