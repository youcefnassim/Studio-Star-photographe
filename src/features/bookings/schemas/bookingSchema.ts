import { z } from 'zod';
import { emailSchema, nonEmptyTextSchema, phoneSchema } from '@/lib/validation/common';
import { isValidCalendarIsoDate } from '@/utils/format';

export const BOOKING_EVENT_TYPES = [
  'Mariage complet',
  'Cérémonie / Henné',
  'Séance Engagement',
  'Séance Couple',
  'Portrait Éditorial',
  'Événement Privé',
  'Prestation Sur-Mesure',
] as const;

export const bookingFormSchema = z.object({
  full_name: nonEmptyTextSchema('Le nom complet', 120),
  partner_name: z
    .string()
    .trim()
    .max(120, 'Le nom du partenaire ne doit pas dépasser 120 caractères.')
    .optional()
    .or(z.literal('')),
  email: emailSchema,
  phone: phoneSchema,
  event_type: z.string().trim().min(2, "Le type d'événement est requis."),
  event_date: z
    .string()
    .trim()
    .min(1, 'La date souhaitée est requise.')
    .refine(
      (value) => {
        if (!isValidCalendarIsoDate(value)) return false;
        const chosen = new Date(`${value}T00:00:00`);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return chosen >= today;
      },
      { message: "La date de l'événement doit être aujourd'hui ou ultérieure." },
    ),
  venue: nonEmptyTextSchema("Le lieu de l'événement", 180),
  package_id: z.string().trim().optional().or(z.literal('')),
  estimated_budget: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine(
      (val) => {
        if (!val) return true;
        const num = Number(val);
        return Number.isFinite(num) && num > 0 && num <= 50_000_000;
      },
      { message: 'Veuillez saisir un budget numérique valide en DA.' },
    ),
  message: z
    .string()
    .trim()
    .max(2000, 'Votre message ne doit pas dépasser 2000 caractères.')
    .optional()
    .or(z.literal('')),
  // Champ honeypot anti-spam (doit rester vide)
  website_url: z.string().max(0).optional().or(z.literal('')),
});

export type BookingFormValues = z.infer<typeof bookingFormSchema>;

