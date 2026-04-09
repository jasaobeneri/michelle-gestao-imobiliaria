import { z } from 'zod';

export const contractSchema = z.object({
  id: z.string().optional(),
  propertyId: z.string().min(1, 'Selecione um imóvel'),
  tenantId: z.string().min(1, 'Selecione um inquilino'),
  startDate: z.string().min(1, 'Data de início é obrigatória'),
  endDate: z.string().min(1, 'Data de fim é obrigatória'),
  monthlyValue: z.coerce.number().min(1, 'O valor deve ser maior que zero'),
  dueDay: z.coerce.number().min(1, 'Dia inválido').max(31, 'Dia inválido'),
  adjustmentIndex: z.string().optional(),
  guaranteeType: z.string().optional(),
  status: z.enum(['Ativo', 'Vencendo', 'Encerrado', 'Rescindido']).default('Ativo'),
  observations: z.string().optional(),
});

export type ContractFormData = z.infer<typeof contractSchema>;
