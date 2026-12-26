import { useQuery } from '@tanstack/react-query';
import {
  fetchSiteMediaSlots,
  SITE_MEDIA_SLOTS_META,
  type SiteMediaSlotKey,
} from '@/features/public/services/siteMediaService';

export function useSiteMediaSlots() {
  const query = useQuery({
    queryKey: ['site-media-slots'],
    queryFn: fetchSiteMediaSlots,
    staleTime: 60_000,
  });

  const getSlotUrl = (key: SiteMediaSlotKey): string => {
    const custom = query.data?.[key]?.image_url;
    if (custom) return custom;
    const meta = SITE_MEDIA_SLOTS_META.find((m) => m.key === key);
    return meta?.defaultUrl ?? '';
  };

  return {
    ...query,
    getSlotUrl,
  };
}

