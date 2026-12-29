-- ─────────────────────────────────────────────────────────────────────────────
-- Migration / Seed: 20261229010000_import_carteira.sql
-- Importação idempotente da planilha "RELAÇÃO IMÓVEIS CARTEIRA"
-- Total: 33 Proprietários · 43 Imóveis (38 Alugados + 5 Disponíveis) · 38 Inquilinos · 38 Contratos
-- Pode ser executado com segurança mais de uma vez sem duplicar registros.
-- ─────────────────────────────────────────────────────────────────────────────

DO $$
DECLARE
  v_owner_id UUID;
  v_prop_id UUID;
  v_tenant_id UUID;
BEGIN

  -- ── Código 001.01: Rua República de Cuba, 718 B ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('FABIANO EZEQUIEL BARBOSA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('001.01', 'FABIANO EZEQUIEL BARBOSA', '', '', '', 10, 'Código na carteira: 001.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 001.01]%' OR UPPER(TRIM(address)) = UPPER('Rua República de Cuba, 718 B')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Casa', 'Rua República de Cuba, 718 B', '', 'Buchholz',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 850.00, 0, 0,
      'Alugado', '[Código 001.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('FERNANDO VAZ CORRÊA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'FERNANDO VAZ CORRÊA', '', '', '', 'Código do imóvel na carteira: 001.01', v_prop_id, 'Ativo',
      '2025-08-01', '2028-02-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2025-08-01', '2028-02-01',
      850.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 001.01]'
    );
  END IF;

  -- ── Código 002.01: Av. Presidente Vargas, 445 - Bl 6B Apto 403 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('JOSÉ ASSUMPÇÃO BENERI') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('002.01', 'JOSÉ ASSUMPÇÃO BENERI', '', '', '', 10, 'Código na carteira: 002.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 002.01]%' OR UPPER(TRIM(address)) = UPPER('Av. Presidente Vargas, 445 - Bl 6B Apto 403')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Av. Presidente Vargas, 445 - Bl 6B Apto 403', '', 'Parque São Pedro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 645.00, 0, 0,
      'Alugado', '[Código 002.01] Prazo inicial encerrado em 10/08/2024 (prorrogado por prazo indeterminado).', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('ALISSON DAS NEVES GRILLO')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'ALISSON DAS NEVES GRILLO', '', '', '', 'Código do imóvel na carteira: 002.01 | Prazo inicial encerrado em 10/08/2024 (prorrogado por prazo indeterminado).', v_prop_id, 'Ativo',
      '2022-02-10', '2024-08-10'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2022-02-10', '2024-08-10',
      645.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 002.01] Prazo inicial encerrado em 10/08/2024 (prorrogado por prazo indeterminado).'
    );
  END IF;

  -- ── Código 003.01: Rua Luiz Loréa, 267 - Apto 301 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('MARA RÚBIA COSTA MARCHIORI') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('003.01', 'MARA RÚBIA COSTA MARCHIORI', '', '', '', 10, 'Códigos na carteira: 003.01, 010.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 003.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Luiz Loréa, 267 - Apto 301')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Luiz Loréa, 267 - Apto 301', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 700.00, 0, 0,
      'Alugado', '[Código 003.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('ROSI LEAL DA SILVEIRA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'ROSI LEAL DA SILVEIRA', '', '', '', 'Código do imóvel na carteira: 003.01', v_prop_id, 'Ativo',
      '2025-07-15', '2028-01-05'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2025-07-15', '2028-01-05',
      700.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 003.01]'
    );
  END IF;

  -- ── Código 004.01: Rua Luiz Loréa, 267 - Apto 101 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('LUIZ ALBERTO DA COSTA MARCHIORI') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('004.01', 'LUIZ ALBERTO DA COSTA MARCHIORI', '', '', '', 10, 'Códigos na carteira: 004.01, 012.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 004.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Luiz Loréa, 267 - Apto 101')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Luiz Loréa, 267 - Apto 101', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 650.00, 0, 0,
      'Alugado', '[Código 004.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('CELIO BATISTA MOREIRA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'CELIO BATISTA MOREIRA', '', '', '', 'Código do imóvel na carteira: 004.01', v_prop_id, 'Ativo',
      '2026-04-13', '2028-10-13'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2026-04-13', '2028-10-13',
      650.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 004.01]'
    );
  END IF;

  -- ── Código 005.01: Rua Buarque de Macedo, 40 - Apto 202 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('DINARTE RODALES DE SOUZA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('005.01', 'DINARTE RODALES DE SOUZA', '', '', '', 10, 'Código na carteira: 005.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 005.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Buarque de Macedo, 40 - Apto 202')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Buarque de Macedo, 40 - Apto 202', '', 'Cidade Nova',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 900.00, 0, 0,
      'Alugado', '[Código 005.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('VITÓRIA ÁVILA BASTOS')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'VITÓRIA ÁVILA BASTOS', '', '', '', 'Código do imóvel na carteira: 005.01', v_prop_id, 'Ativo',
      '2025-09-19', '2028-03-19'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2025-09-19', '2028-03-19',
      900.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 005.01]'
    );
  END IF;

  -- ── Código 006.01: Rua Cristóvão Colombo, 528 - Apto 1106 (Box 68) ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('CARLOS GUILHERME PRADO DA MATA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('006.01', 'CARLOS GUILHERME PRADO DA MATA', '', '', '', 10, 'Código na carteira: 006.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 006.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Cristóvão Colombo, 528 - Apto 1106 (Box 68)')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Cristóvão Colombo, 528 - Apto 1106 (Box 68)', '', 'Cidade Nova',
      'Rio Grande', 'RS', '', 0, 0, 0, 1, 1500.00, 0, 0,
      'Alugado', '[Código 006.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('LUCAS DE BRITO BERARDI')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'LUCAS DE BRITO BERARDI', '', '', '', 'Código do imóvel na carteira: 006.01', v_prop_id, 'Ativo',
      '2025-07-01', '2028-01-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2025-07-01', '2028-01-01',
      1500.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 006.01]'
    );
  END IF;

  -- ── Código 007.01: Rua General Vitorino, 92 - Bloco A Apto 304 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('FABIA RENATA DE MELLO PEREZ') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('007.01', 'FABIA RENATA DE MELLO PEREZ', '', '', '', 10, 'Códigos na carteira: 007.01, 008.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 007.01]%' OR UPPER(TRIM(address)) = UPPER('Rua General Vitorino, 92 - Bloco A Apto 304')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua General Vitorino, 92 - Bloco A Apto 304', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 700.00, 0, 0,
      'Alugado', '[Código 007.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('LUIZ VINICIUS SEDREZ MARTINS')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'LUIZ VINICIUS SEDREZ MARTINS', '', '', '', 'Código do imóvel na carteira: 007.01', v_prop_id, 'Ativo',
      '2026-06-01', '2028-12-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2026-06-01', '2028-12-01',
      700.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 007.01]'
    );
  END IF;

  -- ── Código 008.01: Rua Francisco Marques, 333 - Apto 402 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('FABIA RENATA DE MELLO PEREZ') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('007.01', 'FABIA RENATA DE MELLO PEREZ', '', '', '', 10, 'Códigos na carteira: 007.01, 008.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 008.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Francisco Marques, 333 - Apto 402')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Francisco Marques, 333 - Apto 402', '', 'Vila Santa Tereza',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 900.00, 0, 0,
      'Alugado', '[Código 008.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('LARISSA MARTINS CORREA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'LARISSA MARTINS CORREA', '', '', '', 'Código do imóvel na carteira: 008.01', v_prop_id, 'Ativo',
      '2026-03-18', '2028-09-18'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2026-03-18', '2028-09-18',
      900.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 008.01]'
    );
  END IF;

  -- ── Código 009.01: Av. Portugal, 224 - Bl A Apto 402 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('MARLENE DA SILVA GONÇALVES') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('009.01', 'MARLENE DA SILVA GONÇALVES', '', '', '', 10, 'Código na carteira: 009.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 009.01]%' OR UPPER(TRIM(address)) = UPPER('Av. Portugal, 224 - Bl A Apto 402')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Av. Portugal, 224 - Bl A Apto 402', '', 'Cidade Nova',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 430.00, 0, 0,
      'Alugado', '[Código 009.01] Prazo inicial encerrado em 24/11/2025 (prorrogado por prazo indeterminado).', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('DAISON WELLINTON VIEIRA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'DAISON WELLINTON VIEIRA', '', '', '', 'Código do imóvel na carteira: 009.01 | Prazo inicial encerrado em 24/11/2025 (prorrogado por prazo indeterminado).', v_prop_id, 'Ativo',
      '2023-05-24', '2025-11-24'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2023-05-24', '2025-11-24',
      430.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 009.01] Prazo inicial encerrado em 24/11/2025 (prorrogado por prazo indeterminado).'
    );
  END IF;

  -- ── Código 010.01: Rua Luiz Loréa, 267 - Apto 304 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('MARA RÚBIA COSTA MARCHIORI') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('003.01', 'MARA RÚBIA COSTA MARCHIORI', '', '', '', 10, 'Códigos na carteira: 003.01, 010.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 010.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Luiz Loréa, 267 - Apto 304')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Luiz Loréa, 267 - Apto 304', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 700.00, 0, 0,
      'Alugado', '[Código 010.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('LUCAS AKIO BABA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'LUCAS AKIO BABA', '', '', '', 'Código do imóvel na carteira: 010.01', v_prop_id, 'Ativo',
      '2026-03-01', '2028-09-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2026-03-01', '2028-09-01',
      700.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 010.01]'
    );
  END IF;

  -- ── Código 012.01: Rua Luiz Loréa, 267 - Apto 204 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('LUIZ ALBERTO DA COSTA MARCHIORI') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('004.01', 'LUIZ ALBERTO DA COSTA MARCHIORI', '', '', '', 10, 'Códigos na carteira: 004.01, 012.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 012.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Luiz Loréa, 267 - Apto 204')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Luiz Loréa, 267 - Apto 204', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 700.00, 0, 0,
      'Alugado', '[Código 012.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('LEANDRO DOS SANTOS BARBOSA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'LEANDRO DOS SANTOS BARBOSA', '', '', '', 'Código do imóvel na carteira: 012.01', v_prop_id, 'Ativo',
      '2026-03-01', '2028-09-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2026-03-01', '2028-09-01',
      700.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 012.01]'
    );
  END IF;

  -- ── Código 013.01: Rua Bento Gonçalves, 494 - Apto 102 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('SILVIA MARIANA NAVARRINA MOURA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('013.01', 'SILVIA MARIANA NAVARRINA MOURA', '', '', '', 10, 'Código na carteira: 013.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 013.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Bento Gonçalves, 494 - Apto 102')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Bento Gonçalves, 494 - Apto 102', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 950.00, 0, 0,
      'Alugado', '[Código 013.01] Prazo inicial encerrado em 01/05/2022 (prorrogado por prazo indeterminado).', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('WAGNER DINIZ DE DINIZ')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'WAGNER DINIZ DE DINIZ', '', '', '', 'Código do imóvel na carteira: 013.01 | Prazo inicial encerrado em 01/05/2022 (prorrogado por prazo indeterminado).', v_prop_id, 'Ativo',
      '2019-11-01', '2022-05-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2019-11-01', '2022-05-01',
      950.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 013.01] Prazo inicial encerrado em 01/05/2022 (prorrogado por prazo indeterminado).'
    );
  END IF;

  -- ── Código 014.01: Rua Bernardo Taveira, 508 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('RAFAEL MACHADO MARTINEZ') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('014.01', 'RAFAEL MACHADO MARTINEZ', '', '', '', 10, 'Código na carteira: 014.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 014.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Bernardo Taveira, 508')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Casa', 'Rua Bernardo Taveira, 508', '', 'Vila Militar',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 600.00, 0, 0,
      'Alugado', '[Código 014.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('ANDRÉ LUIS DA SILVA TEIXEIRA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'ANDRÉ LUIS DA SILVA TEIXEIRA', '', '', '', 'Código do imóvel na carteira: 014.01', v_prop_id, 'Ativo',
      '2025-11-01', '2028-05-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2025-11-01', '2028-05-01',
      600.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 014.01]'
    );
  END IF;

  -- ── Código 015.01: Rua Luiz Loréa, 267 - Apto 103 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('NATALIA DA COSTA MARCHIORI') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('015.01', 'NATALIA DA COSTA MARCHIORI', '', '', '', 10, 'Códigos na carteira: 015.01, 020.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 015.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Luiz Loréa, 267 - Apto 103')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Luiz Loréa, 267 - Apto 103', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 600.00, 0, 0,
      'Alugado', '[Código 015.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('RAYLA RIBEIRO VELHO')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'RAYLA RIBEIRO VELHO', '', '', '', 'Código do imóvel na carteira: 015.01', v_prop_id, 'Ativo',
      '2024-06-27', '2026-12-27'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2024-06-27', '2026-12-27',
      600.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 015.01]'
    );
  END IF;

  -- ── Código 016.01: Rua Pedro de Sá Freitas, 260 - Bl 02 Apto 307 (Box 110) ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('NADIA CONCEIÇÃO SILVA DA ROSA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('016.01', 'NADIA CONCEIÇÃO SILVA DA ROSA', '', '', '', 10, 'Código na carteira: 016.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 016.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Pedro de Sá Freitas, 260 - Bl 02 Apto 307 (Box 110)')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Pedro de Sá Freitas, 260 - Bl 02 Apto 307 (Box 110)', '', 'Parque Residencial Coelho',
      'Rio Grande', 'RS', '', 0, 0, 0, 1, 605.00, 0, 0,
      'Alugado', '[Código 016.01] Prazo inicial encerrado em 01/02/2022 (prorrogado por prazo indeterminado).', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('MERILICE MADRUGA DOS SANTOS')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'MERILICE MADRUGA DOS SANTOS', '', '', '', 'Código do imóvel na carteira: 016.01 | Prazo inicial encerrado em 01/02/2022 (prorrogado por prazo indeterminado).', v_prop_id, 'Ativo',
      '2019-08-01', '2022-02-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2019-08-01', '2022-02-01',
      605.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 016.01] Prazo inicial encerrado em 01/02/2022 (prorrogado por prazo indeterminado).'
    );
  END IF;

  -- ── Código 017.01: Av. Presidente Vargas, 445 - Bloco 8A Apto 108 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('VANDORA SILVA PASSOS') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('017.01', 'VANDORA SILVA PASSOS', '', '', '', 10, 'Código na carteira: 017.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 017.01]%' OR UPPER(TRIM(address)) = UPPER('Av. Presidente Vargas, 445 - Bloco 8A Apto 108')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Av. Presidente Vargas, 445 - Bloco 8A Apto 108', '', 'Parque São Pedro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 0.00, 0, 0,
      'Disponível', '[Código 017.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  -- ── Código 018.01: Rua Pedro de Sá Freitas, 240 - Bl 8 Apto 432 (Box 170) ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('MIREJA LOREA GONÇALVES DA SILVA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('018.01', 'MIREJA LOREA GONÇALVES DA SILVA', '', '', '', 10, 'Código na carteira: 018.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 018.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Pedro de Sá Freitas, 240 - Bl 8 Apto 432 (Box 170)')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Pedro de Sá Freitas, 240 - Bl 8 Apto 432 (Box 170)', '', 'Parque Residencial Coelho',
      'Rio Grande', 'RS', '', 0, 0, 0, 1, 1200.00, 0, 0,
      'Alugado', '[Código 018.01] Na planilha constava término 22/01/2026 (ajustado +30 meses para 22/01/2029; revisar caso o início real tenha sido 22/07/2023).', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('BRUNO RODRIGUES MORAES')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'BRUNO RODRIGUES MORAES', '', '', '', 'Código do imóvel na carteira: 018.01 | Na planilha constava término 22/01/2026 (ajustado +30 meses para 22/01/2029; revisar caso o início real tenha sido 22/07/2023).', v_prop_id, 'Ativo',
      '2026-07-22', '2029-01-22'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2026-07-22', '2029-01-22',
      1200.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 018.01] Na planilha constava término 22/01/2026 (ajustado +30 meses para 22/01/2029; revisar caso o início real tenha sido 22/07/2023).'
    );
  END IF;

  -- ── Código 019.01: Rua Bento Gonçalves, 8 - Bloco A Apto 201 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('ESTELA RODRIGUES DA ROSA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('019.01', 'ESTELA RODRIGUES DA ROSA', '', '', '', 10, 'Código na carteira: 019.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 019.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Bento Gonçalves, 8 - Bloco A Apto 201')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Bento Gonçalves, 8 - Bloco A Apto 201', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 1600.00, 0, 0,
      'Alugado', '[Código 019.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('JONATHAN HUCH DA SILVA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'JONATHAN HUCH DA SILVA', '', '', '', 'Código do imóvel na carteira: 019.01', v_prop_id, 'Ativo',
      '2026-04-06', '2028-10-06'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2026-04-06', '2028-10-06',
      1600.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 019.01]'
    );
  END IF;

  -- ── Código 020.01: Rua Luiz Loréa, 267 - Apto 202 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('NATALIA DA COSTA MARCHIORI') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('015.01', 'NATALIA DA COSTA MARCHIORI', '', '', '', 10, 'Códigos na carteira: 015.01, 020.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 020.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Luiz Loréa, 267 - Apto 202')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Luiz Loréa, 267 - Apto 202', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 759.00, 0, 0,
      'Alugado', '[Código 020.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('ERICK PORTO SCHNEIDER')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'ERICK PORTO SCHNEIDER', '', '', '', 'Código do imóvel na carteira: 020.01', v_prop_id, 'Ativo',
      '2024-01-02', '2026-07-02'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2024-01-02', '2026-07-02',
      759.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 020.01]'
    );
  END IF;

  -- ── Código 021.01: Av. Rheingantz, 71 - Bloco D Apto 402 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('GUILHERME OLIVEIRA DE BIASI') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('021.01', 'GUILHERME OLIVEIRA DE BIASI', '', '', '', 10, 'Código na carteira: 021.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 021.01]%' OR UPPER(TRIM(address)) = UPPER('Av. Rheingantz, 71 - Bloco D Apto 402')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Av. Rheingantz, 71 - Bloco D Apto 402', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 1600.00, 0, 0,
      'Alugado', '[Código 021.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('SUZETE MATTOS FAGUNDES')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'SUZETE MATTOS FAGUNDES', '', '', '', 'Código do imóvel na carteira: 021.01', v_prop_id, 'Ativo',
      '2026-03-18', '2028-09-18'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2026-03-18', '2028-09-18',
      1600.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 021.01]'
    );
  END IF;

  -- ── Código 022.03: Rua Benjamin Constant, 438 - Apto 408 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('REGINA DE FATIMA S. DOS SANTOS') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('022.03', 'REGINA DE FATIMA S. DOS SANTOS', '', '', '', 10, 'Código na carteira: 022.03', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 022.03]%' OR UPPER(TRIM(address)) = UPPER('Rua Benjamin Constant, 438 - Apto 408')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Benjamin Constant, 438 - Apto 408', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 533.00, 0, 0,
      'Alugado', '[Código 022.03]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('ANA CAROLINA SCOTT-HOOD DOS SANTOS')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'ANA CAROLINA SCOTT-HOOD DOS SANTOS', '', '', '', 'Código do imóvel na carteira: 022.03', v_prop_id, 'Ativo',
      '2023-11-01', '2026-05-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2023-11-01', '2026-05-01',
      533.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 022.03]'
    );
  END IF;

  -- ── Código 023.01: Av. Itália, 2111 - Bl 4A Apto 403 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('ROSÂNGELA DA SILVA PEREIRA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('023.01', 'ROSÂNGELA DA SILVA PEREIRA', '', '', '', 10, 'Código na carteira: 023.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 023.01]%' OR UPPER(TRIM(address)) = UPPER('Av. Itália, 2111 - Bl 4A Apto 403')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Av. Itália, 2111 - Bl 4A Apto 403', '', 'Carreiros',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 500.00, 0, 0,
      'Alugado', '[Código 023.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('MARINA TAVARES GOMES')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'MARINA TAVARES GOMES', '', '', '', 'Código do imóvel na carteira: 023.01', v_prop_id, 'Ativo',
      '2025-08-01', '2028-02-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2025-08-01', '2028-02-01',
      500.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 023.01]'
    );
  END IF;

  -- ── Código 025.01: Rua República do Líbano, 281 - Sala 202 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('025.01', 'LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI', '', '', '', 10, 'Códigos na carteira: 025.01, 034.01, 037.01, 038.01, 046.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 025.01]%' OR UPPER(TRIM(address)) = UPPER('Rua República do Líbano, 281 - Sala 202')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Comercial', 'Rua República do Líbano, 281 - Sala 202', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 900.00, 0, 0,
      'Alugado', '[Código 025.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('CCIC DO BRASIL INSPECTIONS CERTIFICAÇÕES (Sala 202)')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'CCIC DO BRASIL INSPECTIONS CERTIFICAÇÕES (Sala 202)', '', '', '', 'Código do imóvel na carteira: 025.01', v_prop_id, 'Ativo',
      '2024-08-23', '2027-02-23'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2024-08-23', '2027-02-23',
      900.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 025.01]'
    );
  END IF;

  -- ── Código 026.01: Rua Roberto Socoowski, 881 - Bl 12 Apto 703 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('BRUNO FERNANDO VALENTIM BASTOS') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('026.01', 'BRUNO FERNANDO VALENTIM BASTOS', '', '', '', 10, 'Código na carteira: 026.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 026.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Roberto Socoowski, 881 - Bl 12 Apto 703')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Roberto Socoowski, 881 - Bl 12 Apto 703', '', 'Vila São João',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 0.00, 0, 0,
      'Disponível', '[Código 026.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  -- ── Código 027.01: Rua Roberto Socoowski, 881 - Bl 19 Apto 202 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('MARISA HELENA VIEIRA DA ROSA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('027.01', 'MARISA HELENA VIEIRA DA ROSA', '', '', '', 10, 'Código na carteira: 027.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 027.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Roberto Socoowski, 881 - Bl 19 Apto 202')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Roberto Socoowski, 881 - Bl 19 Apto 202', '', 'Vila São João',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 533.00, 0, 0,
      'Alugado', '[Código 027.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('ALEXANDRE CORREA CORREA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'ALEXANDRE CORREA CORREA', '', '', '', 'Código do imóvel na carteira: 027.01', v_prop_id, 'Ativo',
      '2023-11-10', '2026-05-10'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2023-11-10', '2026-05-10',
      533.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 027.01]'
    );
  END IF;

  -- ── Código 028.01: Rua Roberto Socoowski, 757 - Casa 118 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('BRUNO TORRES FERREIRA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('028.01', 'BRUNO TORRES FERREIRA', '', '', '', 10, 'Código na carteira: 028.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 028.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Roberto Socoowski, 757 - Casa 118')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Casa', 'Rua Roberto Socoowski, 757 - Casa 118', '', 'Vila São João',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 837.40, 0, 0,
      'Alugado', '[Código 028.01] Prazo inicial encerrado em 01/02/2023 (prorrogado por prazo indeterminado).', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('CAMILA BOTTERO CORREA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'CAMILA BOTTERO CORREA', '', '', '', 'Código do imóvel na carteira: 028.01 | Prazo inicial encerrado em 01/02/2023 (prorrogado por prazo indeterminado).', v_prop_id, 'Ativo',
      '2020-08-01', '2023-02-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2020-08-01', '2023-02-01',
      837.40, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 028.01] Prazo inicial encerrado em 01/02/2023 (prorrogado por prazo indeterminado).'
    );
  END IF;

  -- ── Código 029.01: Av. Santos Dumont, 653 - Bloco 9 Apto 201 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('MARIA LUIZA ANDRESKI BARROS') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('029.01', 'MARIA LUIZA ANDRESKI BARROS', '', '', '', 10, 'Código na carteira: 029.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 029.01]%' OR UPPER(TRIM(address)) = UPPER('Av. Santos Dumont, 653 - Bloco 9 Apto 201')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Av. Santos Dumont, 653 - Bloco 9 Apto 201', '', 'Junção',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 750.00, 0, 0,
      'Alugado', '[Código 029.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('DIEGO FRANCISCO DOS SANTOS')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'DIEGO FRANCISCO DOS SANTOS', '', '', '', 'Código do imóvel na carteira: 029.01', v_prop_id, 'Ativo',
      '2025-07-15', '2028-01-15'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2025-07-15', '2028-01-15',
      750.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 029.01]'
    );
  END IF;

  -- ── Código 030.01: Rua Dom Bosco, 1037 - Bl 5 Apto 220 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('ANGELO SANTOS DA COSTA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('030.01', 'ANGELO SANTOS DA COSTA', '', '', '', 10, 'Código na carteira: 030.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 030.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Dom Bosco, 1037 - Bl 5 Apto 220')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Dom Bosco, 1037 - Bl 5 Apto 220', '', 'Cidade Nova',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 700.00, 0, 0,
      'Alugado', '[Código 030.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('FLÁVIA DE MORAES CEIGLINSKI')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'FLÁVIA DE MORAES CEIGLINSKI', '', '', '', 'Código do imóvel na carteira: 030.01', v_prop_id, 'Ativo',
      '2026-02-01', '2028-08-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2026-02-01', '2028-08-01',
      700.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 030.01]'
    );
  END IF;

  -- ── Código 031.01: Rua Major Carlos Pinto, 123 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('MANOEL EDUARDO DE MIRANDA MARCOS') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('031.01', 'MANOEL EDUARDO DE MIRANDA MARCOS', '', '', '', 10, 'Código na carteira: 031.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 031.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Major Carlos Pinto, 123')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Casa', 'Rua Major Carlos Pinto, 123', '', 'Cidade Nova',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 1800.00, 0, 0,
      'Alugado', '[Código 031.01] Na planilha constava término 18/02/2026 (ajustado +30 meses para 18/02/2029; revisar caso o início real tenha sido 18/08/2023).', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('DANIEL MEIRELES COSTA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'DANIEL MEIRELES COSTA', '', '', '', 'Código do imóvel na carteira: 031.01 | Na planilha constava término 18/02/2026 (ajustado +30 meses para 18/02/2029; revisar caso o início real tenha sido 18/08/2023).', v_prop_id, 'Ativo',
      '2026-08-18', '2029-02-18'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2026-08-18', '2029-02-18',
      1800.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 031.01] Na planilha constava término 18/02/2026 (ajustado +30 meses para 18/02/2029; revisar caso o início real tenha sido 18/08/2023).'
    );
  END IF;

  -- ── Código 032.01: Rua Roberto Socoowski, 881 - Bloco 28 Apto 703 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('ADRIANA DE LOURDES BATISTA ROCHA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('032.01', 'ADRIANA DE LOURDES BATISTA ROCHA', '', '', '', 10, 'Código na carteira: 032.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 032.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Roberto Socoowski, 881 - Bloco 28 Apto 703')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Roberto Socoowski, 881 - Bloco 28 Apto 703', '', 'Vila São João',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 750.00, 0, 0,
      'Alugado', '[Código 032.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('CAROLINE MOREIRA GOULART')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'CAROLINE MOREIRA GOULART', '', '', '', 'Código do imóvel na carteira: 032.01', v_prop_id, 'Ativo',
      '2026-05-01', '2028-11-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2026-05-01', '2028-11-01',
      750.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 032.01]'
    );
  END IF;

  -- ── Código 033.01: Rua Roberto Socoowski, 757 - Casa 73 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('LIDIANE DE LIMA FREIRE') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('033.01', 'LIDIANE DE LIMA FREIRE', '', '', '', 10, 'Código na carteira: 033.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 033.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Roberto Socoowski, 757 - Casa 73')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Casa', 'Rua Roberto Socoowski, 757 - Casa 73', '', 'Vila São João',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 750.00, 0, 0,
      'Alugado', '[Código 033.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('ALEXANDRE TOMAZ ARRIECHE FILHO')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'ALEXANDRE TOMAZ ARRIECHE FILHO', '', '', '', 'Código do imóvel na carteira: 033.01', v_prop_id, 'Ativo',
      '2025-09-06', '2028-03-06'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2025-09-06', '2028-03-06',
      750.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 033.01]'
    );
  END IF;

  -- ── Código 034.01: Rua República do Líbano, 281 - Sala 201 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('025.01', 'LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI', '', '', '', 10, 'Códigos na carteira: 025.01, 034.01, 037.01, 038.01, 046.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 034.01]%' OR UPPER(TRIM(address)) = UPPER('Rua República do Líbano, 281 - Sala 201')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Comercial', 'Rua República do Líbano, 281 - Sala 201', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 1194.67, 0, 0,
      'Alugado', '[Código 034.01] Contrato por prazo indeterminado (conforme planilha da carteira).', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('CCIC DO BRASIL INSPECTIONS CERTIFICAÇÕES (Sala 201)')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'CCIC DO BRASIL INSPECTIONS CERTIFICAÇÕES (Sala 201)', '', '', '', 'Código do imóvel na carteira: 034.01 | Contrato por prazo indeterminado (conforme planilha da carteira).', v_prop_id, 'Ativo',
      '2024-08-23', '2029-12-31'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2024-08-23', '2029-12-31',
      1194.67, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 034.01] Contrato por prazo indeterminado (conforme planilha da carteira).'
    );
  END IF;

  -- ── Código 035.01: Rua Cachoeira do Iguaçu, 498 A ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('SONIA VIEIRA TEIXEIRA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('035.01', 'SONIA VIEIRA TEIXEIRA', '', '', '', 10, 'Código na carteira: 035.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 035.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Cachoeira do Iguaçu, 498 A')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Casa', 'Rua Cachoeira do Iguaçu, 498 A', '', 'Cassino',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 1100.00, 0, 0,
      'Alugado', '[Código 035.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('THEILLOR FONSECA DUTRA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'THEILLOR FONSECA DUTRA', '', '', '', 'Código do imóvel na carteira: 035.01', v_prop_id, 'Ativo',
      '2026-04-14', '2028-10-14'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2026-04-14', '2028-10-14',
      1100.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 035.01]'
    );
  END IF;

  -- ── Código 036.01: Rua Visconde do Rio Grande, 467 - Bloco 2 Apto 303 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('BRUNA SANTOS DOS SANTOS') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('036.01', 'BRUNA SANTOS DOS SANTOS', '', '', '', 10, 'Código na carteira: 036.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 036.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Visconde do Rio Grande, 467 - Bloco 2 Apto 303')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Visconde do Rio Grande, 467 - Bloco 2 Apto 303', '', 'Cidade Nova',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 895.00, 0, 0,
      'Alugado', '[Código 036.01] Prazo inicial encerrado em 01/05/2025 (prorrogado por prazo indeterminado).', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('RENAN PACHECO LAVAREDA CORREA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'RENAN PACHECO LAVAREDA CORREA', '', '', '', 'Código do imóvel na carteira: 036.01 | Prazo inicial encerrado em 01/05/2025 (prorrogado por prazo indeterminado).', v_prop_id, 'Ativo',
      '2022-11-01', '2025-05-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2022-11-01', '2025-05-01',
      895.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 036.01] Prazo inicial encerrado em 01/05/2025 (prorrogado por prazo indeterminado).'
    );
  END IF;

  -- ── Código 037.01: Rua República do Líbano, 281 - Sala 101 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('025.01', 'LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI', '', '', '', 10, 'Códigos na carteira: 025.01, 034.01, 037.01, 038.01, 046.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 037.01]%' OR UPPER(TRIM(address)) = UPPER('Rua República do Líbano, 281 - Sala 101')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Comercial', 'Rua República do Líbano, 281 - Sala 101', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 0.00, 0, 0,
      'Disponível', '[Código 037.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  -- ── Código 038.01: Rua República do Líbano, 281 - Sala 102 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('025.01', 'LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI', '', '', '', 10, 'Códigos na carteira: 025.01, 034.01, 037.01, 038.01, 046.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 038.01]%' OR UPPER(TRIM(address)) = UPPER('Rua República do Líbano, 281 - Sala 102')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Comercial', 'Rua República do Líbano, 281 - Sala 102', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 0.00, 0, 0,
      'Disponível', '[Código 038.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  -- ── Código 040.01: Rua dos Andradas, 436 - Apto 101 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('JEFERSON CAUMO') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('040.01', 'JEFERSON CAUMO', '', '', '', 10, 'Códigos na carteira: 040.01, 042.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 040.01]%' OR UPPER(TRIM(address)) = UPPER('Rua dos Andradas, 436 - Apto 101')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua dos Andradas, 436 - Apto 101', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 1331.75, 0, 0,
      'Alugado', '[Código 040.01] Prazo inicial encerrado em 01/07/2025 (prorrogado por prazo indeterminado).', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('FELIPE BITENCOURT DE SOUZA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'FELIPE BITENCOURT DE SOUZA', '', '', '', 'Código do imóvel na carteira: 040.01 | Prazo inicial encerrado em 01/07/2025 (prorrogado por prazo indeterminado).', v_prop_id, 'Ativo',
      '2023-01-01', '2025-07-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2023-01-01', '2025-07-01',
      1331.75, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 040.01] Prazo inicial encerrado em 01/07/2025 (prorrogado por prazo indeterminado).'
    );
  END IF;

  -- ── Código 042.01: Rua dos Andradas, 436 - Apto 304 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('JEFERSON CAUMO') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('040.01', 'JEFERSON CAUMO', '', '', '', 10, 'Códigos na carteira: 040.01, 042.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 042.01]%' OR UPPER(TRIM(address)) = UPPER('Rua dos Andradas, 436 - Apto 304')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua dos Andradas, 436 - Apto 304', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 1065.40, 0, 0,
      'Alugado', '[Código 042.01] Prazo inicial encerrado em 09/08/2025 (prorrogado por prazo indeterminado).', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('RONI FERNANDO PEDRO VIGUINI')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'RONI FERNANDO PEDRO VIGUINI', '', '', '', 'Código do imóvel na carteira: 042.01 | Prazo inicial encerrado em 09/08/2025 (prorrogado por prazo indeterminado).', v_prop_id, 'Ativo',
      '2023-02-09', '2025-08-09'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2023-02-09', '2025-08-09',
      1065.40, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 042.01] Prazo inicial encerrado em 09/08/2025 (prorrogado por prazo indeterminado).'
    );
  END IF;

  -- ── Código 043.01: Rua Luiz Loréa, 267 - Apto 104 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('CRISTIANE DE SOUZA BRAGA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('043.01', 'CRISTIANE DE SOUZA BRAGA', '', '', '', 10, 'Códigos na carteira: 043.01, 047.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 043.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Luiz Loréa, 267 - Apto 104')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Luiz Loréa, 267 - Apto 104', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 800.00, 0, 0,
      'Alugado', '[Código 043.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('RAY NASCIMENTO E SILVA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'RAY NASCIMENTO E SILVA', '', '', '', 'Código do imóvel na carteira: 043.01', v_prop_id, 'Ativo',
      '2025-05-15', '2027-11-15'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2025-05-15', '2027-11-15',
      800.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 043.01]'
    );
  END IF;

  -- ── Código 044.01: Rua Ana Pernigotti, 557 - Casa 11 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('TAIBER FABRICIO GONZALES CORREA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('044.01', 'TAIBER FABRICIO GONZALES CORREA', '', '', '', 10, 'Código na carteira: 044.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 044.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Ana Pernigotti, 557 - Casa 11')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Casa', 'Rua Ana Pernigotti, 557 - Casa 11', '', 'Bolaxa',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 1066.00, 0, 0,
      'Alugado', '[Código 044.01] Prazo inicial encerrado em 19/12/2025 (prorrogado por prazo indeterminado).', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('DEIVID VIEIRA TEIXEIRA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'DEIVID VIEIRA TEIXEIRA', '', '', '', 'Código do imóvel na carteira: 044.01 | Prazo inicial encerrado em 19/12/2025 (prorrogado por prazo indeterminado).', v_prop_id, 'Ativo',
      '2023-06-19', '2025-12-19'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2023-06-19', '2025-12-19',
      1066.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 044.01] Prazo inicial encerrado em 19/12/2025 (prorrogado por prazo indeterminado).'
    );
  END IF;

  -- ── Código 045.01: Av. Rheingantz, 71 - Bloco D Apto 504 (Box 303) ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('LUCIANO TAUBNER MARREIRO') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('045.01', 'LUCIANO TAUBNER MARREIRO', '', '', '', 10, 'Código na carteira: 045.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 045.01]%' OR UPPER(TRIM(address)) = UPPER('Av. Rheingantz, 71 - Bloco D Apto 504 (Box 303)')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Av. Rheingantz, 71 - Bloco D Apto 504 (Box 303)', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 1, 1200.00, 0, 0,
      'Alugado', '[Código 045.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('VINICIUS RODRIGUES DA SILVA')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'VINICIUS RODRIGUES DA SILVA', '', '', '', 'Código do imóvel na carteira: 045.01', v_prop_id, 'Ativo',
      '2026-06-01', '2028-12-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2026-06-01', '2028-12-01',
      1200.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 045.01]'
    );
  END IF;

  -- ── Código 046.01: Rua Paulino Modernell, 851 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('025.01', 'LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI', '', '', '', 10, 'Códigos na carteira: 025.01, 034.01, 037.01, 038.01, 046.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 046.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Paulino Modernell, 851')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Casa', 'Rua Paulino Modernell, 851', '', 'Cassino',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 3410.00, 0, 0,
      'Alugado', '[Código 046.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants
  WHERE property_id = v_prop_id OR UPPER(TRIM(name)) = UPPER('JULIANA ALVARIZA ZOGBI')
  LIMIT 1;
  IF v_tenant_id IS NULL THEN
    INSERT INTO public.tenants (
      name, cpf, phone, email, observations, property_id, status, start_date, end_date
    ) VALUES (
      'JULIANA ALVARIZA ZOGBI', '', '', '', 'Código do imóvel na carteira: 046.01', v_prop_id, 'Ativo',
      '2023-10-01', '2026-04-01'
    )
    RETURNING id INTO v_tenant_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contracts WHERE property_id = v_prop_id AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO public.contracts (
      property_id, tenant_id, start_date, end_date, monthly_value, due_day,
      adjustment_index, guarantee_type, status, observations
    ) VALUES (
      v_prop_id, v_tenant_id, '2023-10-01', '2026-04-01',
      3410.00, 10, 'IGP-M', 'Caução', 'Ativo', '[Código 046.01]'
    );
  END IF;

  -- ── Código 047.01: Rua Luiz Loréa, 267 - Apto 302 ──
  SELECT id INTO v_owner_id FROM public.owners WHERE UPPER(TRIM(name)) = UPPER('CRISTIANE DE SOUZA BRAGA') LIMIT 1;
  IF v_owner_id IS NULL THEN
    INSERT INTO public.owners (code, name, cpf_cnpj, phone, email, commission, observations, is_archived)
    VALUES ('043.01', 'CRISTIANE DE SOUZA BRAGA', '', '', '', 10, 'Códigos na carteira: 043.01, 047.01', false)
    RETURNING id INTO v_owner_id;
  END IF;

  SELECT id INTO v_prop_id FROM public.properties
  WHERE observations LIKE '[Código 047.01]%' OR UPPER(TRIM(address)) = UPPER('Rua Luiz Loréa, 267 - Apto 302')
  LIMIT 1;
  IF v_prop_id IS NULL THEN
    INSERT INTO public.properties (
      owner_id, type, address, house_number, neighborhood, city, state, zip_code,
      area, bedrooms, bathrooms, parking_spots, rent_value, iptu_value, condo_value,
      status, observations, is_public, purpose
    ) VALUES (
      v_owner_id, 'Apartamento', 'Rua Luiz Loréa, 267 - Apto 302', '', 'Centro',
      'Rio Grande', 'RS', '', 0, 0, 0, 0, 0.00, 0, 0,
      'Disponível', '[Código 047.01]', false, 'Aluguel'
    )
    RETURNING id INTO v_prop_id;
  END IF;
END $$;
