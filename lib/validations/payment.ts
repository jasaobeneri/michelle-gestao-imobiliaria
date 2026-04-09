import { z } from 'zod';

export const repasseSchema = z.object({
  receiptDate: z.string().optional(),
  ownerPaymentDate: z.string().min(1, 'A data do repasse é obrigatória'),
  value: z.coerce.number().min(0, 'O valor não pode ser negativo'),
  observations: z.string().optional(),
  generateReceipt: z.boolean().default(false).optional(),
});

export type RepasseFormData = z.infer<typeof repasseSchema>;
