import { useEffect, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  applySiteThemeToDocument,
  fetchSiteTheme,
  readCachedSiteTheme,
} from '@/features/theme/siteTheme';

// Applique immédiatement le dernier thème connu avant le premier rendu React
applySiteThemeToDocument(readCachedSiteTheme());

export function SiteThemeProvider({ children }: { children: ReactNode }) {
  const themeQuery = useQuery({
    queryKey: ['site-theme'],
    queryFn: fetchSiteTheme,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (themeQuery.data) {
      applySiteThemeToDocument(themeQuery.data);
    }
  }, [themeQuery.data]);

  return <>{children}</>;
}

