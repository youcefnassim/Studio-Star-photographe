import { z } from 'zod';
import { emailSchema, nonEmptyTextSchema, phoneSchema } from '@/lib/validation/common';

export const clientFormSchema = z.object({
  couple_title: nonEmptyTextSchema('Le nom du dossier couple', 140),
  primary_contact_name: nonEmptyTextSchema('Le contact principal', 120),
  partner_name: z
    .string()
    .trim()
    .max(120, 'Nom trop long.')
    .optional()
    .or(z.literal('')),
  email: emailSchema,
  phone: phoneSchema.optional().or(z.literal('')),
  city: z.string().trim().max(100).optional().or(z.literal('')),
  internal_notes: z.string().trim().max(4000).optional().or(z.literal('')),
});

export const invitePartnerSchema = z.object({
  email: emailSchema,
  phone: phoneSchema.optional().or(z.literal('')),
  relationship: z.enum(['primary', 'partner', 'family']),
});

export type ClientFormValues = z.infer<typeof clientFormSchema>;
export type InvitePartnerFormValues = z.infer<typeof invitePartnerSchema>;

