import { z } from 'zod';

const receiptItemSchema = z.object({
  competenceDate: z.string().min(1, 'Mês obrigatório'),
  baseValue: z.coerce.number().optional(),
  luz: z.coerce.number().optional(),
  agua: z.coerce.number().optional(),
  condominio: z.coerce.number().optional(),
  internet: z.coerce.number().optional(),
  iptu: z.coerce.number().optional(),
  iptuInstallment: z.string().optional(),
  outros: z.coerce.number().optional(),
  multa: z.coerce.number().optional(),
  lateMonths: z.coerce.number().optional(),
  applyPenalty: z.boolean().optional(),
});

export const receiptSchema = z.object({
  id: z.string().optional(),
  type: z.enum(['Inquilino', 'Proprietário']),
  number: z.string().min(1, 'Número do recibo é obrigatório'),
  date: z.string().min(1, 'Data é obrigatória'),
  payer: z.string().min(1, 'Pagador é obrigatório'),
  receiver: z.string().min(1, 'Recebedor é obrigatório'),
  value: z.coerce.number().min(0, 'Valor deve ser positivo'),
  propertyAddress: z.string().optional(),
  competence: z.string().optional(),
  commission: z.coerce.number().optional(),
  netValue: z.coerce.number().optional(),
  description: z.string().optional(),
  status: z.enum(['Pendente', 'Emitido']).optional(),
  tenantName: z.string().optional(),
  ownerName: z.string().optional(),
  
  // Custom calculator fields (not saved directly to DB)
  items: z.array(receiptItemSchema).optional(),
  contractFeeOption: z.string().optional(),
  contractFeeValue: z.coerce.number().optional(),
});

export type ReceiptFormData = z.infer<typeof receiptSchema>;
