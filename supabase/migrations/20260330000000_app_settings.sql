-- Tabela de configurações da imobiliária (singleton - 1 única linha)
CREATE TABLE IF NOT EXISTS app_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL DEFAULT 'Minha Imobiliária',
  cnpj TEXT DEFAULT '',
  creci TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  logo TEXT DEFAULT '',
  dark_mode BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Permite leitura pública (para a página Sobre)
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access on app_settings"
  ON app_settings FOR SELECT
  USING (true);

CREATE POLICY "Allow authenticated update on app_settings"
  ON app_settings FOR UPDATE
  USING (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated insert on app_settings"
  ON app_settings FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');
