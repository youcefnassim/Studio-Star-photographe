import { describe, expect, it } from 'vitest';
import { formatHours, formatPriceDZD, isValidCalendarIsoDate } from '@/utils/format';
import { buildWhatsAppUrl, normalizeWhatsAppDigits } from '@/utils/whatsapp';
import {
  ALBUM_STATUS_META,
  BOOKING_STATUS_META,
  CLIENT_RELATIONSHIP_LABELS,
  EVENT_STATUS_META,
  formatDateFr,
  INVITATION_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
} from '@/utils/statusLabels';

describe('Helpers de formatage & libellés métier', () => {
  it('formate les montants DZD et les durées', () => {
    expect(formatPriceDZD(185000)).toMatch(/185[\s\u00a0\u202f]000 DA/);
    expect(formatHours(12)).toBe('12 h');
  });

  it('formate les dates ISO sans valeur NaN et gère null/undefined ou dates impossibles', () => {
    expect(formatDateFr(null)).toBe('—');
    expect(formatDateFr(undefined)).toBe('—');
    expect(formatDateFr('2026-08-20')).toContain('2026');
    expect(formatDateFr('2026-02-31')).toBe('—');
    expect(isValidCalendarIsoDate('2026-02-31')).toBe(false);
    expect(isValidCalendarIsoDate('2028-02-29')).toBe(true);
  });

  it('normalise correctement les numéros WhatsApp algériens', () => {
    expect(normalizeWhatsAppDigits('')).toBe('');
    expect(normalizeWhatsAppDigits('0770 352 605')).toBe('213770352605');
    expect(normalizeWhatsAppDigits('2130770352605')).toBe('213770352605');
    expect(normalizeWhatsAppDigits('+213-770-352-605')).toBe('213770352605');
    expect(buildWhatsAppUrl('', '')).toBe('');
    expect(buildWhatsAppUrl('0770352605', 'Bonjour')).toBe(
      'https://wa.me/213770352605?text=Bonjour',
    );
  });

  it('couvre tous les statuts et méthodes sans libellé vide', () => {
    for (const meta of Object.values(BOOKING_STATUS_META)) {
      expect(meta.label.length).toBeGreaterThan(0);
    }
    for (const meta of Object.values(EVENT_STATUS_META)) {
      expect(meta.label.length).toBeGreaterThan(0);
    }
    for (const meta of Object.values(ALBUM_STATUS_META)) {
      expect(meta.label.length).toBeGreaterThan(0);
    }
    for (const meta of Object.values(PAYMENT_STATUS_META)) {
      expect(meta.label.length).toBeGreaterThan(0);
    }
    for (const meta of Object.values(INVITATION_STATUS_META)) {
      expect(meta.label.length).toBeGreaterThan(0);
    }
    for (const label of Object.values(PAYMENT_METHOD_LABELS)) {
      expect(label.length).toBeGreaterThan(0);
    }
    for (const label of Object.values(CLIENT_RELATIONSHIP_LABELS)) {
      expect(label.length).toBeGreaterThan(0);
    }
  });
});

