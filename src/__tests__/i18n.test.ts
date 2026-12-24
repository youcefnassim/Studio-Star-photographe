import { describe, expect, it } from 'vitest';
import {
  getLocalizedBookingSteps,
  getLocalizedFallbackPackages,
  getLocalizedPortfolioCategories,
  getLocalizedPortfolioItems,
  getLocalizedServices,
  getLocalizedStudioContact,
  getLocalizedTestimonials,
} from '@/features/public/data/publicEditorialContent';
import { ar } from '@/i18n/locales/ar';
import { en } from '@/i18n/locales/en';
import { fr } from '@/i18n/locales/fr';
import { LOCALE_META, SUPPORTED_LOCALES, type SupportedLocale } from '@/i18n/types';
import { formatHours, formatPriceDZD } from '@/utils/format';
import { formatDateFr } from '@/utils/statusLabels';

function collectKeysAndEmptyStrings(
  obj: unknown,
  prefix = '',
): { keys: string[]; empty: string[] } {
  const keys: string[] = [];
  const empty: string[] = [];

  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const path = prefix ? `${prefix}.${k}` : k;
      if (typeof v === 'string') {
        keys.push(path);
        if (v.trim().length === 0) {
          empty.push(path);
        }
      } else {
        const nested = collectKeysAndEmptyStrings(v, path);
        keys.push(...nested.keys);
        empty.push(...nested.empty);
      }
    }
  }

  return { keys: keys.sort(), empty };
}

describe('Intégration trilingue (FR / EN / AR)', () => {
  it('définit les métadonnées LTR/RTL attendues pour fr, en et ar', () => {
    expect(SUPPORTED_LOCALES).toEqual(['fr', 'en', 'ar']);
    expect(LOCALE_META.fr.dir).toBe('ltr');
    expect(LOCALE_META.en.dir).toBe('ltr');
    expect(LOCALE_META.ar.dir).toBe('rtl');
  });

  it('garantit une parité stricte de clés et aucune chaîne vide entre fr, en et ar', () => {
    const frResult = collectKeysAndEmptyStrings(fr);
    const enResult = collectKeysAndEmptyStrings(en);
    const arResult = collectKeysAndEmptyStrings(ar);

    expect(enResult.keys).toEqual(frResult.keys);
    expect(arResult.keys).toEqual(frResult.keys);
    expect(frResult.empty).toEqual([]);
    expect(enResult.empty).toEqual([]);
    expect(arResult.empty).toEqual([]);
  });

  it('formate les prix, durées et dates selon la locale', () => {
    expect(formatPriceDZD(185000, 'fr')).toMatch(/DA$/);
    expect(formatPriceDZD(185000, 'en')).toMatch(/DZD$/);
    expect(formatPriceDZD(185000, 'ar')).toMatch(/د\.ج$/);

    expect(formatHours(12, 'fr')).toBe('12 h');
    expect(formatHours(12, 'en')).toBe('12 h');
    expect(formatHours(12, 'ar')).toBe('12 س');

    for (const locale of SUPPORTED_LOCALES) {
      const formatted = formatDateFr('2026-08-20', locale);
      expect(formatted).toContain('2026');
      expect(formatted).not.toBe('Invalid Date');
    }
  });

  it('localise tous les contenus éditoriaux publics sans élément vide', () => {
    const expectedLocales: SupportedLocale[] = ['fr', 'en', 'ar'];

    const frCats = getLocalizedPortfolioCategories('fr').length;
    const frItems = getLocalizedPortfolioItems('fr').length;
    const frServices = getLocalizedServices('fr').length;
    const frSteps = getLocalizedBookingSteps('fr').length;
    const frTestimonials = getLocalizedTestimonials('fr').length;
    const frPackages = getLocalizedFallbackPackages('fr').length;

    for (const locale of expectedLocales) {
      expect(getLocalizedPortfolioCategories(locale)).toHaveLength(frCats);
      expect(getLocalizedPortfolioItems(locale)).toHaveLength(frItems);
      expect(getLocalizedServices(locale)).toHaveLength(frServices);
      expect(getLocalizedBookingSteps(locale)).toHaveLength(frSteps);
      expect(getLocalizedTestimonials(locale)).toHaveLength(frTestimonials);
      expect(getLocalizedFallbackPackages(locale)).toHaveLength(frPackages);

      const contact = getLocalizedStudioContact(locale);
      expect(contact.email.length).toBeGreaterThan(0);
      expect(contact.address.length).toBeGreaterThan(0);
      expect(contact.hours.length).toBeGreaterThan(0);
    }
  });
});

