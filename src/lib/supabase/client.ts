import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from '@/lib/env';
import type { Database } from '@/types/database.types';

let supabaseInstance: SupabaseClient<Database> | null = null;

/**
 * Retourne le client Supabase singleton typé.
 * Utilise exclusivement la clé publique anon ; les autorisations réelles sont garanties par RLS.
 */
export function getSupabaseClient(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured) {
    return null;
  }

  if (!supabaseInstance) {
    supabaseInstance = createClient<Database>(
      env.supabaseUrl,
      env.supabaseAnonKey,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          flowType: 'pkce',
          storageKey: 'studio-photostar-auth',
        },
        global: {
          headers: {
            'x-client-info': 'studio-photostar-web/0.1.0',
          },
        },
      },
    );
  }

  return supabaseInstance;
}

/**
 * Accesseur strict pour les services qui exigent un client Supabase opérationnel.
 */
export function requireSupabaseClient(): SupabaseClient<Database> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      "Supabase n'est pas configuré. Renseignez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans .env.local.",
    );
  }
  return client;
}

