import { z } from 'zod';

export const tenantSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(3, 'O nome deve conter pelo menos 3 caracteres'),
  cpf: z
    .string()
    .refine(
      val => !val || val.replace(/\D/g, '').length >= 11,
      'CPF/CNPJ deve conter no mínimo 11 dígitos'
    )
    .default(''),
  rg: z.string().optional(),
  phone: z
    .string()
    .refine(
      val => !val || val.replace(/\D/g, '').length >= 10,
      'Telefone deve conter no mínimo 10 dígitos'
    )
    .default(''),
  email: z.string().email('E-mail inválido').optional().or(z.literal('')),
  profession: z.string().optional(),
  income: z.coerce.number().min(0, 'A renda não pode ser negativa').optional(),
  maritalStatus: z.string().optional(),
  observations: z.string().optional(),
  externalLink: z.string().url('Link inválido').optional().or(z.literal('')),
  guaranteeType: z.enum(['Fiador', 'Caução', 'Seguro Fiança']).optional().or(z.literal('')),
  guarantorName: z.string().optional(),
  guarantorPhone: z.string().optional(),
  guaranteeValue: z.coerce.number().min(0, 'O valor não pode ser negativo').optional(),
  propertyId: z.string().optional(),
  status: z.enum(['Ativo', 'Inativo']).default('Ativo'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  isFreeFromContractFee: z.boolean().default(false).optional(),
});

export type TenantFormData = z.infer<typeof tenantSchema>;
