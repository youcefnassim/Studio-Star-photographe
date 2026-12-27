import { requireSupabaseClient } from '@/lib/supabase/client';
import {
  normalizeEdgeFunctionError,
  normalizeServiceError,
  ServiceError,
} from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type { AlbumStatus } from '@/types/domain.types';

export type AlbumRow = Database['public']['Tables']['albums']['Row'];

export interface EnrichedAlbumRow extends AlbumRow {
  eventTitle: string;
  eventDate: string;
  mediaCount: number;
}

export async function fetchAdminAlbums(params?: {
  eventId?: string;
  status?: AlbumStatus | 'all';
}): Promise<EnrichedAlbumRow[]> {
  const supabase = requireSupabaseClient();

  let query = supabase
    .from('albums')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (params?.eventId) {
    query = query.eq('event_id', params.eventId);
  }
  if (params?.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }

  const { data: albums, error } = await query;
  if (error) {
    throw normalizeServiceError(error, 'Impossible de charger les albums.');
  }

  const rows = albums ?? [];
  const eventIds = Array.from(new Set(rows.map((a) => a.event_id)));
  const albumIds = rows.map((a) => a.id);

  const [eventsRes, mediaRes] = await Promise.all([
    eventIds.length > 0
      ? supabase
          .from('events')
          .select('id, title, event_date')
          .in('id', eventIds)
      : Promise.resolve({ data: [], error: null }),
    albumIds.length > 0
      ? supabase
          .from('media')
          .select('album_id')
          .in('album_id', albumIds)
          .eq('is_archived', false)
          .eq('processing_status', 'ready')
      : Promise.resolve({ data: [], error: null }),
  ]);

  const eventMap = new Map((eventsRes.data ?? []).map((e) => [e.id, e]));
  const mediaCounts = new Map<string, number>();
  for (const m of mediaRes.data ?? []) {
    mediaCounts.set(m.album_id, (mediaCounts.get(m.album_id) ?? 0) + 1);
  }

  return rows.map((album) => {
    const ev = eventMap.get(album.event_id);
    return {
      ...album,
      eventTitle: ev?.title ?? 'Événement',
      eventDate: ev?.event_date ?? '',
      mediaCount: mediaCounts.get(album.id) ?? 0,
    };
  });
}

export async function createAdminAlbum(input: {
  event_id: string;
  title: string;
  description?: string;
  allow_download: boolean;
  allow_zip_download: boolean;
  sort_order: number;
}): Promise<AlbumRow> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('albums')
    .insert({
      event_id: input.event_id,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      allow_download: input.allow_download,
      allow_zip_download: input.allow_zip_download,
      sort_order: input.sort_order,
      status: 'draft',
    })
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(error, "Impossible de créer l'album.");
  }
  return data;
}

export async function updateAdminAlbum(
  albumId: string,
  patch: Database['public']['Tables']['albums']['Update'],
): Promise<AlbumRow> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('albums')
    .update(patch)
    .eq('id', albumId)
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(error, "Impossible de modifier l'album.");
  }
  return data;
}

export async function publishOrTransitionAlbum(params: {
  albumId: string;
  status: AlbumStatus;
  notifyClient?: boolean;
  sendEmail?: boolean;
}): Promise<{
  album: AlbumRow;
  notifiedCount: number;
  emailsDelivered: number;
}> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase.functions.invoke<{
    album: AlbumRow;
    notifiedCount: number;
    emailsDelivered: number;
  }>('publish-album', {
    body: params,
  });

  if (error) {
    throw await normalizeEdgeFunctionError(
      error,
      "Impossible de modifier le statut de publication de l'album.",
    );
  }
  if (!data?.album) {
    throw new ServiceError('Réponse invalide du serveur de publication.');
  }
  return data;
}

