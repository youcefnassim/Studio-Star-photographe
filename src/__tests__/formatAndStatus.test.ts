import { describe, expect, it } from 'vitest';
import { formatHours, formatPriceDZD } from '@/utils/format';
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

  it('formate les dates ISO sans valeur NaN et gère null/undefined', () => {
    expect(formatDateFr(null)).toBe('—');
    expect(formatDateFr(undefined)).toBe('—');
    expect(formatDateFr('2026-08-20')).toContain('2026');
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

