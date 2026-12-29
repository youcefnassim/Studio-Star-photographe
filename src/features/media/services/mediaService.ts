import { requireSupabaseClient } from '@/lib/supabase/client';
import {
  normalizeEdgeFunctionError,
  normalizeServiceError,
  ServiceError,
} from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type { MediaType } from '@/types/domain.types';

export type MediaRow = Database['public']['Tables']['media']['Row'];

export async function fetchAlbumMediaList(params: {
  albumId: string;
  mediaType?: MediaType | 'all';
  includeArchived?: boolean;
}): Promise<MediaRow[]> {
  const supabase = requireSupabaseClient();

  let query = supabase
    .from('media')
    .select('*')
    .eq('album_id', params.albumId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (!params.includeArchived) {
    query = query.eq('is_archived', false);
  }
  if (params.mediaType && params.mediaType !== 'all') {
    query = query.eq('media_type', params.mediaType);
  }

  const { data, error } = await query;
  if (error) {
    throw normalizeServiceError(error, 'Impossible de charger les médias.');
  }
  return data ?? [];
}

export interface SignedMediaBatchResult {
  urls: Record<string, string>;
  expiresAt?: string;
}

export async function fetchSignedMediaUrlBatchWithExpiry(params: {
  mediaIds: string[];
  variant: 'thumbnail' | 'preview' | 'original';
}): Promise<SignedMediaBatchResult> {
  if (params.mediaIds.length === 0) return { urls: {} };
  const supabase = requireSupabaseClient();

  const urlMap: Record<string, string> = {};
  let earliestExpiry: string | undefined;
  const chunkSize = 50;

  for (let i = 0; i < params.mediaIds.length; i += chunkSize) {
    const chunk = params.mediaIds.slice(i, i + chunkSize);
    const { data, error } = await supabase.functions.invoke<{
      urls: Record<string, string>;
      expiresAt?: string;
    }>('get-media-url', {
      body: {
        mediaIds: chunk,
        variant: params.variant,
      },
    });

    if (error) {
      throw await normalizeEdgeFunctionError(
        error,
        'Impossible de générer les accès temporaires aux médias.',
      );
    }

    if (data?.urls) {
      Object.assign(urlMap, data.urls);
    }
    if (
      data?.expiresAt &&
      (!earliestExpiry ||
        new Date(data.expiresAt).getTime() < new Date(earliestExpiry).getTime())
    ) {
      earliestExpiry = data.expiresAt;
    }
  }

  return { urls: urlMap, expiresAt: earliestExpiry };
}

export async function fetchSignedMediaUrlBatch(params: {
  mediaIds: string[];
  variant: 'thumbnail' | 'preview' | 'original';
}): Promise<Record<string, string>> {
  const result = await fetchSignedMediaUrlBatchWithExpiry(params);
  return result.urls;
}

export async function fetchSingleSignedMediaUrl(params: {
  mediaId: string;
  variant: 'thumbnail' | 'preview' | 'original';
  download?: boolean;
}): Promise<string> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase.functions.invoke<{ url?: string }>(
    'get-media-url',
    {
      body: params,
    },
  );

  if (error) {
    throw await normalizeEdgeFunctionError(
      error,
      "Impossible d'obtenir l'accès temporaire à ce média.",
    );
  }
  if (!data?.url) {
    throw new ServiceError('URL signée non retournée par le serveur.');
  }
  return data.url;
}

export async function updateMediaMetadata(
  mediaId: string,
  patch: Pick<
    Database['public']['Tables']['media']['Update'],
    'sort_order' | 'is_archived'
  >,
): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase
    .from('media')
    .update(patch)
    .eq('id', mediaId);

  if (error) {
    throw normalizeServiceError(error, 'Impossible de modifier ce média.');
  }
}

export async function reorderAlbumMedia(
  albumId: string,
  orderedMediaIds: string[],
): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase.rpc('reorder_album_media', {
    p_album_id: albumId,
    p_media_ids: orderedMediaIds,
  });

  if (error) {
    throw normalizeServiceError(
      error,
      "Impossible de réordonner les médias.",
    );
  }
}

export async function swapMediaOrder(
  first: { id: string; sort_order: number },
  second: { id: string; sort_order: number },
): Promise<void> {
  const supabase = requireSupabaseClient();
  const [res1, res2] = await Promise.all([
    supabase
      .from('media')
      .update({ sort_order: second.sort_order })
      .eq('id', first.id),
    supabase
      .from('media')
      .update({ sort_order: first.sort_order })
      .eq('id', second.id),
  ]);

  if (res1.error || res2.error) {
    throw normalizeServiceError(
      res1.error ?? res2.error,
      "Impossible de réordonner les médias.",
    );
  }
}

export async function deleteMediaPermanently(mediaId: string): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase.functions.invoke('complete-upload', {
    body: {
      action: 'delete',
      mediaId,
    },
  });

  if (error) {
    throw await normalizeEdgeFunctionError(
      error,
      'Impossible de supprimer ce média sur Cloudflare R2.',
    );
  }
}

