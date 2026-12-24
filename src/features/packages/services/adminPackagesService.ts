import { requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError } from '@/services/supabaseService';
import type { Database } from '@/types/database.types';

export type PackageRow = Database['public']['Tables']['packages']['Row'];

export async function fetchAdminPackages(): Promise<PackageRow[]> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('packages')
    .select('*')
    .order('sort_order', { ascending: true });

  if (error) {
    throw normalizeServiceError(error, 'Impossible de charger les formules.');
  }
  return data ?? [];
}

export async function createPackage(input: {
  slug: string;
  name: string;
  description: string;
  indicative_price: number;
  duration_hours: number;
  estimated_photos: number;
  includes_video: boolean;
  features: string[];
  is_active: boolean;
  sort_order: number;
}): Promise<PackageRow> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('packages')
    .insert(input)
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(error, 'Impossible de créer la formule.');
  }
  return data;
}

export async function updatePackage(
  packageId: string,
  input: Partial<Omit<PackageRow, 'id' | 'created_at' | 'updated_at'>>,
): Promise<PackageRow> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('packages')
    .update(input)
    .eq('id', packageId)
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(error, 'Impossible de mettre à jour la formule.');
  }
  return data;
}

