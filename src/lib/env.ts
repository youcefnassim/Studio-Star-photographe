import { z } from 'zod';

const optionalString = z
  .string()
  .trim()
  .transform((val) => (val === '' ? undefined : val))
  .optional();

const envSchema = z.object({
  VITE_SUPABASE_URL: z
    .string()
    .trim()
    .url('VITE_SUPABASE_URL doit être une URL HTTPS valide.')
    .optional()
    .or(z.literal('')),
  VITE_SUPABASE_ANON_KEY: optionalString,
  VITE_APP_URL: z
    .string()
    .trim()
    .url()
    .default('http://localhost:5173')
    .catch('http://localhost:5173'),
  VITE_APP_NAME: z.string().trim().min(1).default('Studio Photostar'),
  VITE_TURNSTILE_SITE_KEY: optionalString,
});

const rawEnv = {
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
  VITE_APP_URL: import.meta.env.VITE_APP_URL,
  VITE_APP_NAME: import.meta.env.VITE_APP_NAME,
  VITE_TURNSTILE_SITE_KEY: import.meta.env.VITE_TURNSTILE_SITE_KEY,
};

const parsed = envSchema.safeParse(rawEnv);

export const envConfigErrors: string[] = parsed.success
  ? []
  : parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);

export const env = parsed.success
  ? {
      supabaseUrl: parsed.data.VITE_SUPABASE_URL || '',
      supabaseAnonKey: parsed.data.VITE_SUPABASE_ANON_KEY || '',
      appUrl: parsed.data.VITE_APP_URL,
      appName: parsed.data.VITE_APP_NAME,
      turnstileSiteKey: parsed.data.VITE_TURNSTILE_SITE_KEY,
    }
  : {
      supabaseUrl: '',
      supabaseAnonKey: '',
      appUrl: 'http://localhost:5173',
      appName: 'Studio Photostar',
      turnstileSiteKey: undefined,
    };

export const isSupabaseConfigured = Boolean(
  env.supabaseUrl.length > 0 && env.supabaseAnonKey.length > 0,
);

