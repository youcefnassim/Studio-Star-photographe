import { z } from 'zod';

export const uuidSchema = z
  .string()
  .uuid('Identifiant UUID invalide.');

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Adresse email invalide.');

export const phoneSchema = z
  .string()
  .trim()
  .min(8, 'Numéro de téléphone trop court.')
  .max(32, 'Numéro de téléphone trop long.')
  .regex(
    /^[+0-9\s().-]+$/,
    'Le numéro ne doit contenir que des chiffres, espaces ou + / -.',
  )
  .refine(
    (value) => {
      const digits = value.replace(/\D/g, '').length;
      return digits >= 8 && digits <= 15;
    },
    'Le numéro doit contenir entre 8 et 15 chiffres.',
  );

export const nonEmptyTextSchema = (label: string, max = 200) =>
  z
    .string()
    .trim()
    .min(2, `${label} est requis.`)
    .max(max, `${label} ne doit pas dépasser ${max} caractères.`);

