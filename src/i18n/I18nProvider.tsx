import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { I18nContext, type I18nContextValue } from '@/i18n/i18nContext';
import { ar } from '@/i18n/locales/ar';
import { en } from '@/i18n/locales/en';
import { fr } from '@/i18n/locales/fr';
import {
  LOCALE_META,
  SUPPORTED_LOCALES,
  type SupportedLocale,
  type Translations,
} from '@/i18n/types';

const STORAGE_KEY = 'studio-photostar-locale';

const DICTIONARIES: Record<SupportedLocale, Translations> = {
  fr,
  en,
  ar,
};

function detectInitialLocale(): SupportedLocale {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && (SUPPORTED_LOCALES as readonly string[]).includes(saved)) {
      return saved as SupportedLocale;
    }
    const browserLang = window.navigator.language?.slice(0, 2).toLowerCase();
    if (browserLang === 'ar') return 'ar';
    if (browserLang === 'en') return 'en';
  } catch {
    // Stockage ou window indisponible (environnement de test)
  }
  return 'fr';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<SupportedLocale>(detectInitialLocale);

  const setLocale = useCallback((next: SupportedLocale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignoré
    }
  }, []);

  const meta = LOCALE_META[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = meta.dir;
  }, [locale, meta.dir]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      dir: meta.dir,
      isRtl: meta.dir === 'rtl',
      setLocale,
      t: DICTIONARIES[locale],
    }),
    [locale, meta.dir, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

