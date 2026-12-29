import { useQuery } from '@tanstack/react-query';
import { fetchSignedMediaUrlBatchWithExpiry } from '@/features/media/services/mediaService';

const DEFAULT_STALE_MS = 8 * 60 * 1000;
const MIN_STALE_MS = 60 * 1000;

export function useSignedMediaUrls(
  mediaIds: string[],
  variant: 'thumbnail' | 'preview' | 'original' = 'thumbnail',
) {
  const sortedKey = [...mediaIds].sort().join(',');

  return useQuery({
    queryKey: ['signed-media-urls', variant, sortedKey],
    queryFn: () => fetchSignedMediaUrlBatchWithExpiry({ mediaIds, variant }),
    select: (res) => res.urls,
    enabled: mediaIds.length > 0,
    staleTime: (query) => {
      const expiresAt = query.state.data?.expiresAt;
      if (!expiresAt) return DEFAULT_STALE_MS;
      const ttlMs = new Date(expiresAt).getTime() - Date.now() - 60_000;
      if (!Number.isFinite(ttlMs)) return DEFAULT_STALE_MS;
      return Math.max(MIN_STALE_MS, Math.min(DEFAULT_STALE_MS, ttlMs));
    },
  });
}

