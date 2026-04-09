-- Initial Schema for Michelle - Gestão Imobiliária

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Owners Table
CREATE TABLE IF NOT EXISTS owners (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    cpf_cnpj TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    commission NUMERIC NOT NULL DEFAULT 10,
    bank TEXT,
    account TEXT,
    pix TEXT,
    observations TEXT,
    external_link TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Tenants Table
CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    cpf TEXT NOT NULL,
    rg TEXT,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    profession TEXT,
    income NUMERIC,
    marital_status TEXT,
    observations TEXT,
    external_link TEXT,
    guarantee_type TEXT CHECK (guarantee_type IN ('Fiador', 'Caução', 'Seguro Fiança')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Properties Table
CREATE TABLE IF NOT EXISTS properties (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    owner_id UUID REFERENCES owners(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('Casa', 'Apartamento', 'Kitnet', 'JK', 'Terreno', 'Comercial')),
    address TEXT NOT NULL,
    neighborhood TEXT NOT NULL,
    city TEXT NOT NULL,
    state TEXT NOT NULL,
    zip_code TEXT NOT NULL,
    area NUMERIC NOT NULL,
    bedrooms INTEGER NOT NULL DEFAULT 0,
    bathrooms INTEGER NOT NULL DEFAULT 0,
    parking_spots INTEGER NOT NULL DEFAULT 0,
    rent_value NUMERIC NOT NULL DEFAULT 0,
    iptu_value NUMERIC NOT NULL DEFAULT 0,
    condo_value NUMERIC NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('Disponível', 'Alugado', 'Indisponível')) DEFAULT 'Disponível',
    observations TEXT,
    external_link TEXT,
    video_link TEXT,
    is_public BOOLEAN NOT NULL DEFAULT true,
    purpose TEXT NOT NULL CHECK (purpose IN ('Aluguel', 'Venda', 'Aluguel e Venda')),
    sale_value NUMERIC,
    photos TEXT[], -- Array of image URLs
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Contracts Table
CREATE TABLE IF NOT EXISTS contracts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    monthly_value NUMERIC NOT NULL,
    due_day INTEGER NOT NULL CHECK (due_day >= 1 AND due_day <= 31),
    adjustment_index TEXT NOT NULL,
    guarantee_type TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('Ativo', 'Vencendo', 'Encerrado', 'Rescindido')) DEFAULT 'Ativo',
    observations TEXT,
    end_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Payments Table
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    contract_id UUID REFERENCES contracts(id) ON DELETE CASCADE,
    competence TEXT NOT NULL, -- e.g., "2024-03"
    due_date DATE NOT NULL,
    value NUMERIC NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('Pago', 'Pendente', 'Atrasado', 'Cancelado')) DEFAULT 'Pendente',
    payment_date DATE,
    paid_value NUMERIC,
    penalty NUMERIC DEFAULT 0,
    interest NUMERIC DEFAULT 0,
    observations TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Receipts Table
CREATE TABLE IF NOT EXISTS receipts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type TEXT NOT NULL CHECK (type IN ('Inquilino', 'Proprietário')),
    number TEXT NOT NULL,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    value NUMERIC NOT NULL,
    payer TEXT NOT NULL,
    receiver TEXT NOT NULL,
    description TEXT NOT NULL,
    property_address TEXT,
    competence TEXT,
    commission NUMERIC,
    net_value NUMERIC,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Admin Users Table
CREATE TABLE IF NOT EXISTS admin_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    password TEXT NOT NULL, -- In a real app, this would be handled by Supabase Auth
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Row Level Security (RLS) - Basic Setup
-- For a real app, you'd define more granular policies
ALTER TABLE owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;

-- Create policies (Allowing all for now as requested for integration, but normally restricted to authenticated users)
CREATE POLICY "Allow all access to authenticated users" ON owners FOR ALL USING (true);
CREATE POLICY "Allow all access to authenticated users" ON tenants FOR ALL USING (true);
CREATE POLICY "Allow all access to authenticated users" ON properties FOR ALL USING (true);
CREATE POLICY "Allow all access to authenticated users" ON contracts FOR ALL USING (true);
CREATE POLICY "Allow all access to authenticated users" ON payments FOR ALL USING (true);
CREATE POLICY "Allow all access to authenticated users" ON receipts FOR ALL USING (true);
CREATE POLICY "Allow all access to authenticated users" ON admin_users FOR ALL USING (true);

-- Public access for properties (for the public view)
CREATE POLICY "Allow public read access to public properties" ON properties FOR SELECT USING (is_public = true);

-- Add missing columns to owners and properties tables
ALTER TABLE owners ADD COLUMN IF NOT EXISTS code TEXT;
ALTER TABLE owners ADD COLUMN IF NOT EXISTS contract_fee NUMERIC;
ALTER TABLE owners ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT false;

-- Properties Table
ALTER TABLE properties ADD COLUMN IF NOT EXISTS house_number TEXT;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS main_photo_url TEXT;

-- Tenants Table
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS property_id UUID REFERENCES properties(id) ON DELETE SET NULL;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Ativo';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS start_date DATE;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS end_date DATE;

-- Payments Table
ALTER TABLE payments ADD COLUMN IF NOT EXISTS owner_payment_date DATE;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS owner_payment_status TEXT DEFAULT 'Pendente';

-- Receipts Table
ALTER TABLE receipts DROP COLUMN IF EXISTS tenant_id;
ALTER TABLE receipts DROP COLUMN IF EXISTS owner_id;
