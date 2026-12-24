import { createContext } from 'react';
import type { SupportedLocale, Translations } from '@/i18n/types';

export interface I18nContextValue {
  locale: SupportedLocale;
  dir: 'ltr' | 'rtl';
  isRtl: boolean;
  setLocale: (locale: SupportedLocale) => void;
  t: Translations;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

