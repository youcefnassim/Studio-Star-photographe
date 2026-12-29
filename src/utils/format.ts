import { LOCALE_META, type SupportedLocale } from '@/i18n/types';

export function formatPriceDZD(
  amount: number,
  locale: SupportedLocale = 'fr',
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const intl = LOCALE_META[locale].intlLocale;
  const currency = locale === 'ar' ? 'د.ج' : locale === 'en' ? 'DZD' : 'DA';
  const hasDecimals = Math.abs(safe - Math.round(safe)) >= 0.005;
  return `${new Intl.NumberFormat(intl, {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(safe)} ${currency}`;
}

export function formatHours(
  hours: number,
  locale: SupportedLocale = 'fr',
): string {
  if (locale === 'ar') return `${hours} س`;
  return `${hours} h`;
}

export function getLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidCalendarIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}
