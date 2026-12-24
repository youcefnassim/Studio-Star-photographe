import { z } from 'zod';
import { nonEmptyTextSchema, uuidSchema } from '@/lib/validation/common';

export const eventFormSchema = z.object({
  client_id: uuidSchema,
  package_id: z.string().trim().optional().or(z.literal('')),
  title: nonEmptyTextSchema("Le nom de l'événement", 160),
  event_type: nonEmptyTextSchema("Le type d'événement", 100),
  event_date: z.string().trim().min(1, 'La date est requise.'),
  start_time: z.string().trim().optional().or(z.literal('')),
  venue: nonEmptyTextSchema("Le lieu de l'événement", 180),
  agreed_price: z.coerce
    .number()
    .min(0, 'Le prix convenu doit être positif ou nul.'),
  status: z.enum([
    'planned',
    'in_progress',
    'editing',
    'published',
    'completed',
    'cancelled',
  ]),
  notes: z.string().trim().max(4000).optional().or(z.literal('')),
});

export type EventFormValues = z.infer<typeof eventFormSchema>;

