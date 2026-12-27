import { requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError } from '@/services/supabaseService';
import type { Database } from '@/types/database.types';

export type AlbumSelectionRow =
  Database['public']['Tables']['album_selections']['Row'];

export async function fetchClientAlbumSelections(
  clientId: string,
): Promise<AlbumSelectionRow[]> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('album_selections')
    .select('*')
    .eq('client_id', clientId)
    .order('submitted_at', { ascending: false });

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de charger vos sélections d’album.',
    );
  }
  return data ?? [];
}

export async function submitAlbumSelection(params: {
  albumId: string;
  clientId: string;
  submittedBy: string;
  mediaIds: string[];
  clientNote?: string | null;
}): Promise<AlbumSelectionRow> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('album_selections')
    .upsert(
      {
        album_id: params.albumId,
        client_id: params.clientId,
        submitted_by: params.submittedBy,
        media_ids: params.mediaIds,
        client_note: params.clientNote?.trim() || null,
        status: 'submitted',
        submitted_at: new Date().toISOString(),
      },
      { onConflict: 'album_id,client_id' },
    )
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible d’enregistrer votre sélection pour l’album.',
    );
  }
  return data;
}

export async function fetchAdminAlbumSelections(
  albumIds: string[],
): Promise<AlbumSelectionRow[]> {
  if (albumIds.length === 0) return [];
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('album_selections')
    .select('*')
    .in('album_id', albumIds)
    .order('submitted_at', { ascending: false });

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de charger les sélections clients.',
    );
  }
  return data ?? [];
}

