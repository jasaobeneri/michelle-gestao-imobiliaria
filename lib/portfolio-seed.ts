import { db } from './supabase-service';
import { Owner, Property, Tenant, Contract } from './types';
import { compareCodes, normalizeOwnerBaseCode } from './utils';

export interface PortfolioSeedRow {
  code: string;
  ownerName: string;
  tenantName: string | null;
  address: string;
  neighborhood: string;
  type: Property['type'];
  parkingSpots: number;
  startDate: string | null;
  endDate: string | null;
  rentValue: number;
  note?: string;
}

export const PORTFOLIO_SEED_ROWS: PortfolioSeedRow[] = [
  {
    code: '001.01',
    ownerName: 'FABIANO EZEQUIEL BARBOSA',
    tenantName: 'FERNANDO VAZ CORRÊA',
    address: 'Rua República de Cuba, 718 B',
    neighborhood: 'Buchholz',
    type: 'Casa',
    parkingSpots: 0,
    startDate: '2025-08-01',
    endDate: '2028-02-01',
    rentValue: 850.0,
  },
  {
    code: '002.01',
    ownerName: 'JOSÉ ASSUMPÇÃO BENERI',
    tenantName: 'ALISSON DAS NEVES GRILLO',
    address: 'Av. Presidente Vargas, 445 - Bl 6B Apto 403',
    neighborhood: 'Parque São Pedro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2022-02-10',
    endDate: '2024-08-10',
    rentValue: 645.0,
    note: 'Prazo inicial encerrado em 10/08/2024 (prorrogado por prazo indeterminado).',
  },
  {
    code: '003.01',
    ownerName: 'MARA RÚBIA COSTA MARCHIORI',
    tenantName: 'ROSI LEAL DA SILVEIRA',
    address: 'Rua Luiz Loréa, 267 - Apto 301',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2025-07-15',
    endDate: '2028-01-05',
    rentValue: 700.0,
  },
  {
    code: '004.01',
    ownerName: 'LUIZ ALBERTO DA COSTA MARCHIORI',
    tenantName: 'CELIO BATISTA MOREIRA',
    address: 'Rua Luiz Loréa, 267 - Apto 101',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2026-04-13',
    endDate: '2028-10-13',
    rentValue: 650.0,
  },
  {
    code: '005.01',
    ownerName: 'DINARTE RODALES DE SOUZA',
    tenantName: 'VITÓRIA ÁVILA BASTOS',
    address: 'Rua Buarque de Macedo, 40 - Apto 202',
    neighborhood: 'Cidade Nova',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2025-09-19',
    endDate: '2028-03-19',
    rentValue: 900.0,
  },
  {
    code: '006.01',
    ownerName: 'CARLOS GUILHERME PRADO DA MATA',
    tenantName: 'LUCAS DE BRITO BERARDI',
    address: 'Rua Cristóvão Colombo, 528 - Apto 1106 (Box 68)',
    neighborhood: 'Cidade Nova',
    type: 'Apartamento',
    parkingSpots: 1,
    startDate: '2025-07-01',
    endDate: '2028-01-01',
    rentValue: 1500.0,
  },
  {
    code: '007.01',
    ownerName: 'FABIA RENATA DE MELLO PEREZ',
    tenantName: 'LUIZ VINICIUS SEDREZ MARTINS',
    address: 'Rua General Vitorino, 92 - Bloco A Apto 304',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2026-06-01',
    endDate: '2028-12-01',
    rentValue: 700.0,
  },
  {
    code: '008.01',
    ownerName: 'FABIA RENATA DE MELLO PEREZ',
    tenantName: 'LARISSA MARTINS CORREA',
    address: 'Rua Francisco Marques, 333 - Apto 402',
    neighborhood: 'Vila Santa Tereza',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2026-03-18',
    endDate: '2028-09-18',
    rentValue: 900.0,
  },
  {
    code: '009.01',
    ownerName: 'MARLENE DA SILVA GONÇALVES',
    tenantName: 'DAISON WELLINTON VIEIRA',
    address: 'Av. Portugal, 224 - Bl A Apto 402',
    neighborhood: 'Cidade Nova',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2023-05-24',
    endDate: '2025-11-24',
    rentValue: 430.0,
    note: 'Prazo inicial encerrado em 24/11/2025 (prorrogado por prazo indeterminado).',
  },
  {
    code: '010.01',
    ownerName: 'MARA RÚBIA COSTA MARCHIORI',
    tenantName: 'LUCAS AKIO BABA',
    address: 'Rua Luiz Loréa, 267 - Apto 304',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2026-03-01',
    endDate: '2028-09-01',
    rentValue: 700.0,
  },
  {
    code: '012.01',
    ownerName: 'LUIZ ALBERTO DA COSTA MARCHIORI',
    tenantName: 'LEANDRO DOS SANTOS BARBOSA',
    address: 'Rua Luiz Loréa, 267 - Apto 204',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2026-03-01',
    endDate: '2028-09-01',
    rentValue: 700.0,
  },
  {
    code: '013.01',
    ownerName: 'SILVIA MARIANA NAVARRINA MOURA',
    tenantName: 'WAGNER DINIZ DE DINIZ',
    address: 'Rua Bento Gonçalves, 494 - Apto 102',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2019-11-01',
    endDate: '2022-05-01',
    rentValue: 950.0,
    note: 'Prazo inicial encerrado em 01/05/2022 (prorrogado por prazo indeterminado).',
  },
  {
    code: '014.01',
    ownerName: 'RAFAEL MACHADO MARTINEZ',
    tenantName: 'ANDRÉ LUIS DA SILVA TEIXEIRA',
    address: 'Rua Bernardo Taveira, 508',
    neighborhood: 'Vila Militar',
    type: 'Casa',
    parkingSpots: 0,
    startDate: '2025-11-01',
    endDate: '2028-05-01',
    rentValue: 600.0,
  },
  {
    code: '015.01',
    ownerName: 'NATALIA DA COSTA MARCHIORI',
    tenantName: 'RAYLA RIBEIRO VELHO',
    address: 'Rua Luiz Loréa, 267 - Apto 103',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2024-06-27',
    endDate: '2026-12-27',
    rentValue: 600.0,
  },
  {
    code: '016.01',
    ownerName: 'NADIA CONCEIÇÃO SILVA DA ROSA',
    tenantName: 'MERILICE MADRUGA DOS SANTOS',
    address: 'Rua Pedro de Sá Freitas, 260 - Bl 02 Apto 307 (Box 110)',
    neighborhood: 'Parque Residencial Coelho',
    type: 'Apartamento',
    parkingSpots: 1,
    startDate: '2019-08-01',
    endDate: '2022-02-01',
    rentValue: 605.0,
    note: 'Prazo inicial encerrado em 01/02/2022 (prorrogado por prazo indeterminado).',
  },
  {
    code: '017.01',
    ownerName: 'VANDORA SILVA PASSOS',
    tenantName: null,
    address: 'Av. Presidente Vargas, 445 - Bloco 8A Apto 108',
    neighborhood: 'Parque São Pedro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: null,
    endDate: null,
    rentValue: 0,
  },
  {
    code: '018.01',
    ownerName: 'MIREJA LOREA GONÇALVES DA SILVA',
    tenantName: 'BRUNO RODRIGUES MORAES',
    address: 'Rua Pedro de Sá Freitas, 240 - Bl 8 Apto 432 (Box 170)',
    neighborhood: 'Parque Residencial Coelho',
    type: 'Apartamento',
    parkingSpots: 1,
    startDate: '2026-07-22',
    endDate: '2029-01-22',
    rentValue: 1200.0,
    note: 'Na planilha constava término 22/01/2026 (ajustado +30 meses para 22/01/2029; revisar caso o início real tenha sido 22/07/2023).',
  },
  {
    code: '019.01',
    ownerName: 'ESTELA RODRIGUES DA ROSA',
    tenantName: 'JONATHAN HUCH DA SILVA',
    address: 'Rua Bento Gonçalves, 8 - Bloco A Apto 201',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2026-04-06',
    endDate: '2028-10-06',
    rentValue: 1600.0,
  },
  {
    code: '020.01',
    ownerName: 'NATALIA DA COSTA MARCHIORI',
    tenantName: 'ERICK PORTO SCHNEIDER',
    address: 'Rua Luiz Loréa, 267 - Apto 202',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2024-01-02',
    endDate: '2026-07-02',
    rentValue: 759.0,
  },
  {
    code: '021.01',
    ownerName: 'GUILHERME OLIVEIRA DE BIASI',
    tenantName: 'SUZETE MATTOS FAGUNDES',
    address: 'Av. Rheingantz, 71 - Bloco D Apto 402',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2026-03-18',
    endDate: '2028-09-18',
    rentValue: 1600.0,
  },
  {
    code: '022.03',
    ownerName: 'REGINA DE FATIMA S. DOS SANTOS',
    tenantName: 'ANA CAROLINA SCOTT-HOOD DOS SANTOS',
    address: 'Rua Benjamin Constant, 438 - Apto 408',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2023-11-01',
    endDate: '2026-05-01',
    rentValue: 533.0,
  },
  {
    code: '023.01',
    ownerName: 'ROSÂNGELA DA SILVA PEREIRA',
    tenantName: 'MARINA TAVARES GOMES',
    address: 'Av. Itália, 2111 - Bl 4A Apto 403',
    neighborhood: 'Carreiros',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2025-08-01',
    endDate: '2028-02-01',
    rentValue: 500.0,
  },
  {
    code: '025.01',
    ownerName: 'LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI',
    tenantName: 'CCIC DO BRASIL INSPECTIONS CERTIFICAÇÕES (Sala 202)',
    address: 'Rua República do Líbano, 281 - Sala 202',
    neighborhood: 'Centro',
    type: 'Comercial',
    parkingSpots: 0,
    startDate: '2024-08-23',
    endDate: '2027-02-23',
    rentValue: 900.0,
  },
  {
    code: '026.01',
    ownerName: 'BRUNO FERNANDO VALENTIM BASTOS',
    tenantName: null,
    address: 'Rua Roberto Socoowski, 881 - Bl 12 Apto 703',
    neighborhood: 'Vila São João',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: null,
    endDate: null,
    rentValue: 0,
  },
  {
    code: '027.01',
    ownerName: 'MARISA HELENA VIEIRA DA ROSA',
    tenantName: 'ALEXANDRE CORREA CORREA',
    address: 'Rua Roberto Socoowski, 881 - Bl 19 Apto 202',
    neighborhood: 'Vila São João',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2023-11-10',
    endDate: '2026-05-10',
    rentValue: 533.0,
  },
  {
    code: '028.01',
    ownerName: 'BRUNO TORRES FERREIRA',
    tenantName: 'CAMILA BOTTERO CORREA',
    address: 'Rua Roberto Socoowski, 757 - Casa 118',
    neighborhood: 'Vila São João',
    type: 'Casa',
    parkingSpots: 0,
    startDate: '2020-08-01',
    endDate: '2023-02-01',
    rentValue: 837.4,
    note: 'Prazo inicial encerrado em 01/02/2023 (prorrogado por prazo indeterminado).',
  },
  {
    code: '029.01',
    ownerName: 'MARIA LUIZA ANDRESKI BARROS',
    tenantName: 'DIEGO FRANCISCO DOS SANTOS',
    address: 'Av. Santos Dumont, 653 - Bloco 9 Apto 201',
    neighborhood: 'Junção',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2025-07-15',
    endDate: '2028-01-15',
    rentValue: 750.0,
  },
  {
    code: '030.01',
    ownerName: 'ANGELO SANTOS DA COSTA',
    tenantName: 'FLÁVIA DE MORAES CEIGLINSKI',
    address: 'Rua Dom Bosco, 1037 - Bl 5 Apto 220',
    neighborhood: 'Cidade Nova',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2026-02-01',
    endDate: '2028-08-01',
    rentValue: 700.0,
  },
  {
    code: '031.01',
    ownerName: 'MANOEL EDUARDO DE MIRANDA MARCOS',
    tenantName: 'DANIEL MEIRELES COSTA',
    address: 'Rua Major Carlos Pinto, 123',
    neighborhood: 'Cidade Nova',
    type: 'Casa',
    parkingSpots: 0,
    startDate: '2026-08-18',
    endDate: '2029-02-18',
    rentValue: 1800.0,
    note: 'Na planilha constava término 18/02/2026 (ajustado +30 meses para 18/02/2029; revisar caso o início real tenha sido 18/08/2023).',
  },
  {
    code: '032.01',
    ownerName: 'ADRIANA DE LOURDES BATISTA ROCHA',
    tenantName: 'CAROLINE MOREIRA GOULART',
    address: 'Rua Roberto Socoowski, 881 - Bloco 28 Apto 703',
    neighborhood: 'Vila São João',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2026-05-01',
    endDate: '2028-11-01',
    rentValue: 750.0,
  },
  {
    code: '033.01',
    ownerName: 'LIDIANE DE LIMA FREIRE',
    tenantName: 'ALEXANDRE TOMAZ ARRIECHE FILHO',
    address: 'Rua Roberto Socoowski, 757 - Casa 73',
    neighborhood: 'Vila São João',
    type: 'Casa',
    parkingSpots: 0,
    startDate: '2025-09-06',
    endDate: '2028-03-06',
    rentValue: 750.0,
  },
  {
    code: '034.01',
    ownerName: 'LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI',
    tenantName: 'CCIC DO BRASIL INSPECTIONS CERTIFICAÇÕES (Sala 201)',
    address: 'Rua República do Líbano, 281 - Sala 201',
    neighborhood: 'Centro',
    type: 'Comercial',
    parkingSpots: 0,
    startDate: '2024-08-23',
    endDate: '2029-12-31',
    rentValue: 1194.67,
    note: 'Contrato por prazo indeterminado (conforme planilha da carteira).',
  },
  {
    code: '035.01',
    ownerName: 'SONIA VIEIRA TEIXEIRA',
    tenantName: 'THEILLOR FONSECA DUTRA',
    address: 'Rua Cachoeira do Iguaçu, 498 A',
    neighborhood: 'Cassino',
    type: 'Casa',
    parkingSpots: 0,
    startDate: '2026-04-14',
    endDate: '2028-10-14',
    rentValue: 1100.0,
  },
  {
    code: '036.01',
    ownerName: 'BRUNA SANTOS DOS SANTOS',
    tenantName: 'RENAN PACHECO LAVAREDA CORREA',
    address: 'Rua Visconde do Rio Grande, 467 - Bloco 2 Apto 303',
    neighborhood: 'Cidade Nova',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2022-11-01',
    endDate: '2025-05-01',
    rentValue: 895.0,
    note: 'Prazo inicial encerrado em 01/05/2025 (prorrogado por prazo indeterminado).',
  },
  {
    code: '037.01',
    ownerName: 'LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI',
    tenantName: null,
    address: 'Rua República do Líbano, 281 - Sala 101',
    neighborhood: 'Centro',
    type: 'Comercial',
    parkingSpots: 0,
    startDate: null,
    endDate: null,
    rentValue: 0,
  },
  {
    code: '038.01',
    ownerName: 'LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI',
    tenantName: null,
    address: 'Rua República do Líbano, 281 - Sala 102',
    neighborhood: 'Centro',
    type: 'Comercial',
    parkingSpots: 0,
    startDate: null,
    endDate: null,
    rentValue: 0,
  },
  {
    code: '040.01',
    ownerName: 'JEFERSON CAUMO',
    tenantName: 'FELIPE BITENCOURT DE SOUZA',
    address: 'Rua dos Andradas, 436 - Apto 101',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2023-01-01',
    endDate: '2025-07-01',
    rentValue: 1331.75,
    note: 'Prazo inicial encerrado em 01/07/2025 (prorrogado por prazo indeterminado).',
  },
  {
    code: '042.01',
    ownerName: 'JEFERSON CAUMO',
    tenantName: 'RONI FERNANDO PEDRO VIGUINI',
    address: 'Rua dos Andradas, 436 - Apto 304',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2023-02-09',
    endDate: '2025-08-09',
    rentValue: 1065.4,
    note: 'Prazo inicial encerrado em 09/08/2025 (prorrogado por prazo indeterminado).',
  },
  {
    code: '043.01',
    ownerName: 'CRISTIANE DE SOUZA BRAGA',
    tenantName: 'RAY NASCIMENTO E SILVA',
    address: 'Rua Luiz Loréa, 267 - Apto 104',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: '2025-05-15',
    endDate: '2027-11-15',
    rentValue: 800.0,
  },
  {
    code: '044.01',
    ownerName: 'TAIBER FABRICIO GONZALES CORREA',
    tenantName: 'DEIVID VIEIRA TEIXEIRA',
    address: 'Rua Ana Pernigotti, 557 - Casa 11',
    neighborhood: 'Bolaxa',
    type: 'Casa',
    parkingSpots: 0,
    startDate: '2023-06-19',
    endDate: '2025-12-19',
    rentValue: 1066.0,
    note: 'Prazo inicial encerrado em 19/12/2025 (prorrogado por prazo indeterminado).',
  },
  {
    code: '045.01',
    ownerName: 'LUCIANO TAUBNER MARREIRO',
    tenantName: 'VINICIUS RODRIGUES DA SILVA',
    address: 'Av. Rheingantz, 71 - Bloco D Apto 504 (Box 303)',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 1,
    startDate: '2026-06-01',
    endDate: '2028-12-01',
    rentValue: 1200.0,
  },
  {
    code: '046.01',
    ownerName: 'LUIZ A. C. MARCHIORI E NATÁLIA C. MARCHIORI',
    tenantName: 'JULIANA ALVARIZA ZOGBI',
    address: 'Rua Paulino Modernell, 851',
    neighborhood: 'Cassino',
    type: 'Casa',
    parkingSpots: 0,
    startDate: '2023-10-01',
    endDate: '2026-04-01',
    rentValue: 3410.0,
  },
  {
    code: '047.01',
    ownerName: 'CRISTIANE DE SOUZA BRAGA',
    tenantName: null,
    address: 'Rua Luiz Loréa, 267 - Apto 302',
    neighborhood: 'Centro',
    type: 'Apartamento',
    parkingSpots: 0,
    startDate: null,
    endDate: null,
    rentValue: 0,
  },
];

export interface PortfolioImportSummary {
  createdOwners: number;
  createdProperties: number;
  createdTenants: number;
  createdContracts: number;
  skippedProperties: number;
}

const norm = (s: string | undefined | null) =>
  (s || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();

/**
 * Importa de forma 100% idempotente os 33 proprietários, 43 imóveis,
 * 38 inquilinos e 38 contratos da planilha "RELAÇÃO IMÓVEIS CARTEIRA".
 */
export async function importPortfolioToSupabase(): Promise<PortfolioImportSummary> {
  const [existingOwners, existingProperties, existingTenants, existingContracts] =
    await Promise.all([
      db.owners.getAll(),
      db.properties.getAll(),
      db.tenants.getAll(),
      db.contracts.getAll(),
    ]);

  const ownerByName = new Map<string, Owner>();
  for (const o of existingOwners) {
    ownerByName.set(norm(o.name), o);
  }

  // Agrupa códigos por proprietário para definir o código base (3 dígitos) e códigos sequenciais dos imóveis
  const codesByOwner = new Map<string, string[]>();
  for (const row of PORTFOLIO_SEED_ROWS) {
    const key = norm(row.ownerName);
    const list = codesByOwner.get(key) || [];
    list.push(row.code);
    codesByOwner.set(key, list);
  }

  // 1. Cria proprietários faltantes (código base de 3 dígitos, ex: "026")
  const uniqueOwnerNames = Array.from(new Set(PORTFOLIO_SEED_ROWS.map(r => r.ownerName)));
  let createdOwners = 0;

  const missingOwnerPayloads = uniqueOwnerNames
    .filter(name => !ownerByName.has(norm(name)))
    .map(name => {
      const codes = codesByOwner.get(norm(name)) || [];
      const baseCode = normalizeOwnerBaseCode(codes[0]);
      return {
        code: baseCode,
        name,
        cpfCnpj: '',
        phone: '',
        email: '',
        commission: 10,
        observations: '',
        isArchived: false,
      } satisfies Omit<Owner, 'id'>;
    });

  if (missingOwnerPayloads.length > 0) {
    const createdList = await Promise.all(missingOwnerPayloads.map(p => db.owners.create(p)));
    for (const created of createdList) {
      if (created?.id) {
        ownerByName.set(norm(created.name), created);
        createdOwners++;
      }
    }
  }

  // Calcula o código próprio de cada imóvel no formato XXX.01, XXX.02...
  const ownerSeqCounter = new Map<string, number>();
  const targetPropCodeByRow = new Map<string, string>();
  for (const row of PORTFOLIO_SEED_ROWS) {
    const owner = ownerByName.get(norm(row.ownerName));
    const baseCode = normalizeOwnerBaseCode(owner?.code || row.code);
    const seq = (ownerSeqCounter.get(norm(row.ownerName)) || 0) + 1;
    ownerSeqCounter.set(norm(row.ownerName), seq);
    targetPropCodeByRow.set(row.code, `${baseCode}.${String(seq).padStart(2, '0')}`);
  }

  // 2. Cria imóveis faltantes (com campo code próprio interno e observations limpas)
  const propByCode = new Map<string, Property>();
  const propByAddr = new Map<string, Property>();
  for (const p of existingProperties) {
    propByAddr.set(norm(p.address), p);
    if (p.code) propByCode.set(p.code, p);
  }

  let createdProperties = 0;
  let skippedProperties = 0;
  const rowToProperty = new Map<string, Property>();

  const propTasks = PORTFOLIO_SEED_ROWS.map(async row => {
    const assignedCode = targetPropCodeByRow.get(row.code) || row.code;
    const existing =
      propByCode.get(assignedCode) ||
      propByCode.get(row.code) ||
      propByAddr.get(norm(row.address));
    if (existing) {
      rowToProperty.set(row.code, existing);
      skippedProperties++;
      return;
    }

    const owner = ownerByName.get(norm(row.ownerName));
    if (!owner) return;

    const created = await db.properties.create({
      code: assignedCode,
      ownerId: owner.id,
      type: row.type,
      address: row.address,
      houseNumber: '',
      neighborhood: row.neighborhood,
      city: 'Rio Grande',
      state: 'RS',
      zipCode: '',
      area: 0,
      bedrooms: 0,
      bathrooms: 0,
      parkingSpots: row.parkingSpots,
      rentValue: row.rentValue,
      iptuValue: 0,
      condoValue: 0,
      status: row.tenantName ? 'Alugado' : 'Disponível',
      observations: row.note || '',
      isPublic: false,
      purpose: 'Aluguel',
      photos: [],
      mainPhotoUrl: '',
    });

    if (created?.id) {
      rowToProperty.set(row.code, created);
      createdProperties++;
    }
  });

  await Promise.all(propTasks);

  // 3. Cria inquilinos faltantes (para os 38 imóveis alugados)
  const tenantByPropId = new Map<string, Tenant>();
  const tenantByName = new Map<string, Tenant>();
  for (const t of existingTenants) {
    if (t.propertyId) tenantByPropId.set(t.propertyId, t);
    tenantByName.set(norm(t.name), t);
  }

  let createdTenants = 0;
  const rowToTenant = new Map<string, Tenant>();

  const rentedRows = PORTFOLIO_SEED_ROWS.filter(r => Boolean(r.tenantName));
  const tenantTasks = rentedRows.map(async row => {
    const prop = rowToProperty.get(row.code);
    if (!prop || !row.tenantName) return;

    const existing = tenantByPropId.get(prop.id) || tenantByName.get(norm(row.tenantName));
    if (existing) {
      rowToTenant.set(row.code, existing);
      return;
    }

    const obs = row.note || '';
    const created = await db.tenants.create({
      name: row.tenantName,
      cpf: '',
      phone: '',
      email: '',
      observations: obs,
      propertyId: prop.id,
      status: 'Ativo',
      startDate: row.startDate || undefined,
      endDate: row.endDate || undefined,
    });

    if (created?.id) {
      rowToTenant.set(row.code, created);
      createdTenants++;
    }
  });

  await Promise.all(tenantTasks);

  // 4. Cria contratos faltantes (para os 38 imóveis alugados)
  const existingContractKeys = new Set<string>(
    existingContracts.map(c => `${c.propertyId}::${c.tenantId}`)
  );

  let createdContracts = 0;
  const contractTasks = rentedRows.map(async row => {
    const prop = rowToProperty.get(row.code);
    const tenant = rowToTenant.get(row.code);
    if (!prop || !tenant || !row.startDate || !row.endDate) return;

    const key = `${prop.id}::${tenant.id}`;
    if (existingContractKeys.has(key)) return;

    const created = await db.contracts.create({
      propertyId: prop.id,
      tenantId: tenant.id,
      startDate: row.startDate,
      endDate: row.endDate,
      monthlyValue: row.rentValue,
      dueDay: 10,
      adjustmentIndex: 'IGP-M',
      guaranteeType: 'Caução',
      status: 'Ativo',
      observations: row.note || '',
    } satisfies Omit<Contract, 'id'>);

    if (created?.id) {
      createdContracts++;
    }
  });

  await Promise.all(contractTasks);

  return {
    createdOwners,
    createdProperties,
    createdTenants,
    createdContracts,
    skippedProperties,
  };
}

/**
 * Padroniza automaticamente no Supabase os códigos existentes:
 * - Proprietário: código base de 3 dígitos (ex: "026.01" -> "026")
 * - Imóveis: código sequencial próprio vinculado ao proprietário (ex: "026.01", "026.02"...)
 * - Limpa observações antigas de carteira ("Código na carteira: ...") sem perder dados editados.
 */
export async function normalizeExistingCodesInDb(
  owners: Owner[],
  properties: Property[]
): Promise<{ owners: Owner[]; properties: Property[]; didChange: boolean }> {
  if (owners.length === 0 && properties.length === 0) {
    return { owners, properties, didChange: false };
  }

  let didChange = false;
  const usedBaseCodes = new Set<string>();
  const sortedOwners = [...owners].sort((a, b) => compareCodes(a.code, b.code, 'asc'));

  // Reserva códigos base já limpos
  for (const o of sortedOwners) {
    const base = normalizeOwnerBaseCode(o.code);
    if (base && !usedBaseCodes.has(base)) {
      usedBaseCodes.add(base);
    }
  }

  let nextNumeric = 1;
  const allocFreeBase = () => {
    while (usedBaseCodes.has(String(nextNumeric).padStart(3, '0'))) {
      nextNumeric++;
    }
    const allocated = String(nextNumeric).padStart(3, '0');
    usedBaseCodes.add(allocated);
    return allocated;
  };

  const assignedOwnerBase = new Map<string, string>();
  const assignedUsed = new Set<string>();
  for (const o of sortedOwners) {
    let base = normalizeOwnerBaseCode(o.code);
    if (!base || assignedUsed.has(base)) {
      base = allocFreeBase();
    } else {
      assignedUsed.add(base);
    }
    assignedOwnerBase.set(o.id, base);
  }

  const nextOwners = await Promise.all(
    owners.map(async o => {
      const targetCode = assignedOwnerBase.get(o.id) || o.code || '';
      const cleanedOwnerObs = (o.observations || '')
        .replace(/^Códigos? na carteira:\s*[0-9.,\s]+$/i, '')
        .trim();

      if (o.code !== targetCode || (o.observations || '') !== cleanedOwnerObs) {
        try {
          const updated = await db.owners.update(o.id, {
            code: targetCode,
            observations: cleanedOwnerObs,
          });
          if (updated) {
            didChange = true;
            return updated;
          }
        } catch {
          // mantém local caso haja falha pontual de rede
        }
      }
      return o;
    })
  );

  const ownerMap = new Map(nextOwners.map(o => [o.id, o]));
  const propsByOwner = new Map<string, Property[]>();
  for (const p of properties) {
    const key = p.ownerId || '__no_owner__';
    const list = propsByOwner.get(key) || [];
    list.push(p);
    propsByOwner.set(key, list);
  }

  const targetPropCodeById = new Map<string, string>();
  for (const [ownerId, ownerProps] of propsByOwner.entries()) {
    const owner = ownerMap.get(ownerId);
    const baseCode = normalizeOwnerBaseCode(owner?.code);
    if (!baseCode) continue;

    const ordered = [...ownerProps].sort((a, b) => {
      const cmp = compareCodes(a.code, b.code, 'asc');
      if (cmp !== 0) return cmp;
      return a.address.localeCompare(b.address, 'pt-BR', { sensitivity: 'base' });
    });

    ordered.forEach((prop, idx) => {
      targetPropCodeById.set(prop.id, `${baseCode}.${String(idx + 1).padStart(2, '0')}`);
    });
  }

  const ownersDidChange = didChange;

  const nextProperties = await Promise.all(
    properties.map(async p => {
      const targetCode = targetPropCodeById.get(p.id);
      if ((targetCode && p.code !== targetCode) || ownersDidChange) {
        try {
          const updated = await db.properties.update(p.id, {
            code: targetCode || p.code,
            observations: p.observations || '',
          });
          if (updated) {
            didChange = true;
            return updated;
          }
        } catch {
          return { ...p, code: targetCode || p.code };
        }
      }
      return p;
    })
  );

  return { owners: nextOwners, properties: nextProperties, didChange };
}
