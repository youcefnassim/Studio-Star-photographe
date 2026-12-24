import { LOCALE_META, type SupportedLocale } from '@/i18n/types';

export function formatPriceDZD(
  amount: number,
  locale: SupportedLocale = 'fr',
): string {
  const intl = LOCALE_META[locale].intlLocale;
  const currency = locale === 'ar' ? 'د.ج' : locale === 'en' ? 'DZD' : 'DA';
  return `${new Intl.NumberFormat(intl, {
    maximumFractionDigits: 0,
  }).format(amount)} ${currency}`;
}

export function formatHours(
  hours: number,
  locale: SupportedLocale = 'fr',
): string {
  if (locale === 'ar') return `${hours} س`;
  return `${hours} h`;
}
