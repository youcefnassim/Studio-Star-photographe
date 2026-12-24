import { z } from 'zod';
import { emailSchema, nonEmptyTextSchema, phoneSchema } from '@/lib/validation/common';

export const strongPasswordSchema = z
  .string()
  .min(10, 'Le mot de passe doit contenir au moins 10 caractères.')
  .max(128, 'Le mot de passe est trop long.')
  .regex(/[A-Z]/, 'Incluez au moins une lettre majuscule.')
  .regex(/[a-z]/, 'Incluez au moins une lettre minuscule.')
  .regex(/[0-9]/, 'Incluez au moins un chiffre.');

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, 'Le mot de passe est requis.')
    .max(128, 'Mot de passe invalide.'),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Les deux mots de passe ne correspondent pas.',
    path: ['confirmPassword'],
  });

export const acceptInvitationNewAccountSchema = z
  .object({
    full_name: nonEmptyTextSchema('Votre nom complet', 120),
    phone: phoneSchema.optional().or(z.literal('')),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Les deux mots de passe ne correspondent pas.',
    path: ['confirmPassword'],
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
export type AcceptInvitationNewAccountValues = z.infer<
  typeof acceptInvitationNewAccountSchema
>;

