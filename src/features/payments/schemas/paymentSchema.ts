import { z } from 'zod';
import { uuidSchema } from '@/lib/validation/common';
import { isValidCalendarIsoDate } from '@/utils/format';

export const manualPaymentSchema = z.object({
  client_id: uuidSchema,
  event_id: uuidSchema,
  amount: z.coerce.number().positive('Le montant doit être supérieur à 0.'),
  payment_date: z
    .string()
    .trim()
    .min(1, 'La date est requise.')
    .refine(isValidCalendarIsoDate, 'La date saisie est invalide.'),
  method: z.enum(['cash', 'bank_transfer', 'ccp', 'other']),
  reference: z.string().trim().max(120).optional().or(z.literal('')),
  status: z.enum(['pending', 'paid']),
  internal_notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export type ManualPaymentValues = z.infer<typeof manualPaymentSchema>;

