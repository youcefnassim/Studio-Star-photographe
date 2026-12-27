import rawLocations from '@/data/algeriaLocations.json';
import type { SupportedLocale } from '@/i18n/types';

export interface AlgeriaCommune {
  fr: string;
  ar: string;
}

export interface AlgeriaWilaya {
  code: number;
  name_fr: string;
  name_ar: string;
  communes: AlgeriaCommune[];
}

export const ALGERIA_WILAYAS: readonly AlgeriaWilaya[] =
  rawLocations as AlgeriaWilaya[];

export function formatWilayaCode(code: number): string {
  return String(code).padStart(2, '0');
}

export function getWilayaLabel(
  wilaya: AlgeriaWilaya,
  locale: SupportedLocale,
): string {
  const name = locale === 'ar' ? wilaya.name_ar : wilaya.name_fr;
  return `${formatWilayaCode(wilaya.code)} — ${name}`;
}

export function getCommuneLabel(
  commune: AlgeriaCommune,
  locale: SupportedLocale,
): string {
  return locale === 'ar' ? commune.ar : commune.fr;
}

