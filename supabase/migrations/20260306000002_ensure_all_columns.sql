-- ─────────────────────────────────────────────────────────────────────────────
-- Migration: garante todas as colunas adicionadas via ALTER TABLE na migration
-- inicial (20260305000000). Se o banco foi criado antes dessas linhas existirem,
-- elas podem estar ausentes, causando erros "column not found in schema cache".
-- Esta migration é idempotente (IF NOT EXISTS em todas as colunas).
-- ─────────────────────────────────────────────────────────────────────────────

-- owners
ALTER TABLE owners ADD COLUMN IF NOT EXISTS code TEXT;
ALTER TABLE owners ADD COLUMN IF NOT EXISTS contract_fee NUMERIC;
ALTER TABLE owners ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT false;

-- properties
ALTER TABLE properties ADD COLUMN IF NOT EXISTS house_number TEXT;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS main_photo_url TEXT;

-- tenants
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS property_id UUID REFERENCES properties(id) ON DELETE SET NULL;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Ativo';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS start_date DATE;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS end_date DATE;

-- payments
ALTER TABLE payments ADD COLUMN IF NOT EXISTS owner_payment_date DATE;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS owner_payment_status TEXT DEFAULT 'Pendente'
  CHECK (owner_payment_status IN ('Pendente', 'Pago'));

-- receipts (remove colunas obsoletas se ainda existirem)
ALTER TABLE receipts DROP COLUMN IF EXISTS tenant_id;
ALTER TABLE receipts DROP COLUMN IF EXISTS owner_id;
