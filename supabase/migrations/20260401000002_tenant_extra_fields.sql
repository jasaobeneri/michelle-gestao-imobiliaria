-- Adicionar novos campos à tabela de inquilinos (tenants)
ALTER TABLE IF EXISTS public.tenants 
ADD COLUMN IF NOT EXISTS maritalStatus TEXT,
ADD COLUMN IF NOT EXISTS guaranteeType TEXT,
ADD COLUMN IF NOT EXISTS guarantorName TEXT,
ADD COLUMN IF NOT EXISTS guarantorPhone TEXT,
ADD COLUMN IF NOT EXISTS guaranteeValue NUMERIC DEFAULT 0;

-- Observação: maritalStatus e marital_status podem variar dependendo do mapeamento do Supabase/PostgREST.
-- Como o projeto usa camelCase nos tipos TS, o PostgREST geralmente faz o mapeamento.
-- Se houver erro de coluna não encontrada, tente renomear para snake_case:
-- ALTER TABLE public.tenants RENAME COLUMN maritalStatus TO marital_status;
-- etc.
