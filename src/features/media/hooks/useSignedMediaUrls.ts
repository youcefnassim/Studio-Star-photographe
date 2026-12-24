import { useQuery } from '@tanstack/react-query';
import { fetchSignedMediaUrlBatch } from '@/features/media/services/mediaService';

export function useSignedMediaUrls(
  mediaIds: string[],
  variant: 'thumbnail' | 'preview' | 'original' = 'thumbnail',
) {
  const sortedKey = [...mediaIds].sort().join(',');

  return useQuery({
    queryKey: ['signed-media-urls', variant, sortedKey],
    queryFn: () => fetchSignedMediaUrlBatch({ mediaIds, variant }),
    enabled: mediaIds.length > 0,
    staleTime: 8 * 60 * 1000, // 8 min (les URLs R2 durent >= 15 min)
  });
}

