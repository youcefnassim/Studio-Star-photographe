import { z } from 'zod';
import { nonEmptyTextSchema } from '@/lib/validation/common';

export const packageFormSchema = z.object({
  name: nonEmptyTextSchema('Le nom du package', 120),
  slug: z
    .string()
    .trim()
    .min(2, 'Le slug est requis.')
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Utilisez uniquement minuscules, chiffres et tirets.'),
  description: z.string().trim().min(10, 'Description requise (min 10 car.).').max(1000),
  indicative_price: z.coerce.number().min(0, 'Prix positif requis.'),
  duration_hours: z.coerce.number().int().min(1, 'Durée minimale 1 heure.'),
  estimated_photos: z.coerce.number().int().min(0),
  includes_video: z.boolean(),
  features_text: z.string().trim().min(3, 'Listez au moins un service inclus.'),
  is_active: z.boolean(),
  sort_order: z.coerce.number().int().min(0),
});

export type PackageFormValues = z.infer<typeof packageFormSchema>;

