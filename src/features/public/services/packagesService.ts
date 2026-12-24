import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseClient } from '@/lib/supabase/client';
import { FALLBACK_PUBLIC_PACKAGES } from '@/features/public/data/publicEditorialContent';
import type { PublicPackageItem } from '@/features/public/types/public.types';
import { normalizeServiceError } from '@/services/supabaseService';

export interface PackagesQueryResult {
  packages: PublicPackageItem[];
  source: 'supabase' | 'preview_fallback';
}

/**
 * Récupère les formules actives depuis PostgreSQL (`public.packages`).
 * Tant que la base Supabase n'est pas configurée ou migrée (Phases 1-3),
 * retourne un jeu de référence clairement signalé comme aperçu indicatif.
 */
export async function fetchActivePublicPackages(): Promise<PackagesQueryResult> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured) {
    return {
      packages: FALLBACK_PUBLIC_PACKAGES,
      source: 'preview_fallback',
    };
  }

  const { data, error } = await supabase
    .from('packages')
    .select(
      'id, slug, name, description, indicative_price, duration_hours, estimated_photos, includes_video, features, sort_order',
    )
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error) {
    // Table non encore créée avant Phase 4 (PGRST205 / 42P01)
    if (error.code === 'PGRST205' || error.code === '42P01') {
      return {
        packages: FALLBACK_PUBLIC_PACKAGES,
        source: 'preview_fallback',
      };
    }
    throw normalizeServiceError(
      error,
      'Impossible de charger les formules du studio.',
    );
  }

  return {
    packages: data ?? [],
    source: 'supabase',
  };
}

