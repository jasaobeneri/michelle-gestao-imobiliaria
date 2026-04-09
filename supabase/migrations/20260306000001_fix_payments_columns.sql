-- Correção: garante colunas de repasse ao proprietário na tabela payments
-- Essas colunas foram adicionadas via ALTER TABLE no final da migration inicial,
-- mas podem não existir se o banco foi criado antes dessa adição.
ALTER TABLE payments ADD COLUMN IF NOT EXISTS owner_payment_date DATE;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS owner_payment_status TEXT DEFAULT 'Pendente'
  CHECK (owner_payment_status IN ('Pendente', 'Pago'));

-- Correção: remove campo password da tabela admin_users (não deve ser carregado para o browser)
-- A autenticação deve ser feita exclusivamente via Supabase Auth.
-- ATENÇÃO: execute SOMENTE se estiver usando Supabase Auth e não o login local.
-- ALTER TABLE admin_users DROP COLUMN IF EXISTS password;
