import { z } from 'zod';

const num = z.any().transform(v => {
  if (v === '' || v === null || v === undefined) return 0;
  const n = Number(v);
  return isNaN(n) ? 0 : n;
});

const numOptional = z.any().transform(v => {
  if (v === '' || v === null || v === undefined) return undefined;
  const n = Number(v);
  return isNaN(n) ? undefined : n;
});

const dateOptional = z.any().transform(v => {
  if (v === '' || v === null || v === undefined) return undefined;
  return String(v);
});

export const propertySchema = z.object({
  id: z.string().optional(),
  code: z.string().optional(),
  ownerId: z.string().min(1, 'Selecione um proprietário'),
  type: z.string().min(1, 'O tipo do imóvel é obrigatório'),
  address: z.string().min(3, 'O endereço é obrigatório'),
  houseNumber: z.string().optional(),
  complement: z.string().optional(),
  block: z.string().optional(),
  condoName: z.string().optional(),
  neighborhood: z.string().min(2, 'Bairro é obrigatório'),
  city: z.string().min(2, 'Cidade é obrigatória'),
  state: z.string().min(2, 'Estado é obrigatório'),
  zipCode: z.string().optional(),
  area: num,
  bedrooms: num,
  bathrooms: num,
  parkingSpots: num,
  rentValue: num,
  adjustedRentValue: numOptional,
  lastAdjustmentDate: dateOptional,
  iptuValue: num,
  condoValue: num,
  saleValue: numOptional,
  status: z.enum(['Disponível', 'Alugado', 'Indisponível']),
  purpose: z.enum(['Aluguel', 'Venda', 'Aluguel e Venda']),
  isPublic: z.boolean().default(false),
  externalLink: z.string().optional(),
  videoLink: z.string().optional(),
  mainPhotoUrl: z.string().optional(),
  photos: z.array(z.string()).optional(),
  observations: z.string().optional(),
});

export type PropertyFormValues = {
  id?: string;
  code?: string;
  ownerId: string;
  type: string;
  address: string;
  houseNumber?: string;
  complement?: string;
  block?: string;
  condoName?: string;
  neighborhood: string;
  city: string;
  state: string;
  zipCode?: string;
  area?: number;
  bedrooms: number;
  bathrooms: number;
  parkingSpots: number;
  rentValue: number;
  adjustedRentValue?: number;
  lastAdjustmentDate?: string;
  iptuValue: number;
  condoValue: number;
  saleValue?: number;
  status: 'Disponível' | 'Alugado' | 'Indisponível';
  purpose: 'Aluguel' | 'Venda' | 'Aluguel e Venda';
  isPublic: boolean;
  externalLink?: string;
  videoLink?: string;
  mainPhotoUrl?: string;
  photos?: string[];
  observations?: string;
};
