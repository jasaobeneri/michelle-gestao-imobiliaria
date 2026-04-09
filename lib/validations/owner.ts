import { z } from 'zod';

export const ownerSchema = z.object({
  id: z.string().optional(),
  code: z.string().optional(),
  name: z.string().min(3, 'O nome deve conter pelo menos 3 caracteres'),
  cpfCnpj: z.string().min(11, 'CPF/CNPJ deve conter no mínimo 11 caracteres'),
  phone: z.string().min(10, 'Telefone inválido'),
  email: z.string().email('E-mail inválido').optional().or(z.literal('')),
  commission: z.coerce.number().min(0, 'A comissão não pode ser negativa'),
  contractFee: z.coerce.number().min(0, 'A taxa não pode ser negativa').optional(),
  bank: z.string().optional(),
  account: z.string().optional(),
  pix: z.string().optional(),
  observations: z.string().optional(),
  externalLink: z.string().url('Link inválido').optional().or(z.literal('')),
  isArchived: z.boolean().optional().default(false),
  splitContractFee: z.boolean().optional().default(false),
});

export type OwnerFormData = z.infer<typeof ownerSchema>;
