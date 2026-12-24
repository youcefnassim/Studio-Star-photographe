import { useQuery } from '@tanstack/react-query';
import { fetchPublicPortfolioItems } from '@/features/public/services/portfolioService';
import type { SupportedLocale } from '@/i18n/types';

export function usePublicPortfolio(locale: SupportedLocale) {
  return useQuery({
    queryKey: ['public-portfolio', locale],
    queryFn: () => fetchPublicPortfolioItems(locale),
    staleTime: 60_000,
  });
}

