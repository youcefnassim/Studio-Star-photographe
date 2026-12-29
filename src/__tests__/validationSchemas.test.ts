import { describe, expect, it } from 'vitest';
import {
  acceptInvitationNewAccountSchema,
  resetPasswordSchema,
  strongPasswordSchema,
} from '@/features/auth/schemas/authSchemas';
import { bookingFormSchema } from '@/features/bookings/schemas/bookingSchema';
import { clientFormSchema } from '@/features/clients/schemas/clientSchemas';
import { eventFormSchema } from '@/features/events/schemas/eventSchemas';
import { packageFormSchema } from '@/features/packages/schemas/packageSchema';
import { manualPaymentSchema } from '@/features/payments/schemas/paymentSchema';

function getFutureDateIso(daysAhead = 30): string {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

describe('Validation Zod — Réservation publique', () => {
  const validBooking = {
    full_name: 'Sarah Benali',
    partner_name: 'Amine Mansouri',
    email: 'SARAH@EXEMPLE.DZ',
    phone: '+213 550 12 34 56',
    event_type: 'Mariage complet',
    event_date: getFutureDateIso(60),
    venue: 'Villa des Oliviers, Alger',
    package_id: '',
    estimated_budget: '185000',
    message: 'Nous préparons notre mariage pour cet été avec 180 invités.',
    website_url: '',
  };

  it('valide une demande complète et normalise email en minuscules', () => {
    const parsed = bookingFormSchema.safeParse(validBooking);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe('sarah@exemple.dz');
    }
  });

  it('rejette une date passée ou calendaire invalide (ex. 2027-02-31)', () => {
    const parsed = bookingFormSchema.safeParse({
      ...validBooking,
      event_date: '2020-01-01',
    });
    expect(parsed.success).toBe(false);
    expect(
      bookingFormSchema.safeParse({
        ...validBooking,
        event_date: '2027-02-31',
      }).success,
    ).toBe(false);
  });

  it('rejette un numéro avec trop peu ou trop de chiffres', () => {
    expect(
      bookingFormSchema.safeParse({ ...validBooking, phone: '+213 55' })
        .success,
    ).toBe(false);
    expect(
      bookingFormSchema.safeParse({
        ...validBooking,
        phone: '+213 550 123 456 789 000',
      }).success,
    ).toBe(false);
  });

  it('rejette une soumission dont le champ honeypot est rempli', () => {
    const parsed = bookingFormSchema.safeParse({
      ...validBooking,
      website_url: 'https://spam.invalid',
    });
    expect(parsed.success).toBe(false);
  });

  it('autorise un message court/vide et rejette un budget négatif', () => {
    expect(
      bookingFormSchema.safeParse({ ...validBooking, message: '' }).success,
    ).toBe(true);
    expect(
      bookingFormSchema.safeParse({ ...validBooking, estimated_budget: '-500' })
        .success,
    ).toBe(false);
  });
});

describe('Validation Zod — Auth & Invitations', () => {
  it('applique la robustesse du mot de passe (10+, maj, min, chiffre)', () => {
    expect(strongPasswordSchema.safeParse('PhotoStar2026').success).toBe(true);
    expect(strongPasswordSchema.safeParse('short1A').success).toBe(false);
    expect(strongPasswordSchema.safeParse('lowercaseonly123').success).toBe(false);
    expect(strongPasswordSchema.safeParse('NoDigitsPassword').success).toBe(false);
  });

  it('vérifie la correspondance des mots de passe', () => {
    expect(
      resetPasswordSchema.safeParse({
        password: 'PhotoStar2026',
        confirmPassword: 'PhotoStar2027',
      }).success,
    ).toBe(false);
    expect(
      acceptInvitationNewAccountSchema.safeParse({
        full_name: 'Amine Mansouri',
        phone: '+213 550 00 00 00',
        password: 'PhotoStar2026',
        confirmPassword: 'PhotoStar2026',
      }).success,
    ).toBe(true);
  });
});

describe('Validation Zod — Modules Admin', () => {
  const validUuid = '11111111-1111-4111-8111-111111111111';

  it('valide un dossier couple client', () => {
    expect(
      clientFormSchema.safeParse({
        couple_title: 'Amine & Sarah',
        primary_contact_name: 'Sarah Benali',
        email: 'sarah@exemple.dz',
      }).success,
    ).toBe(true);
  });

  it('valide un événement et rejette un prix convenu négatif', () => {
    expect(
      eventFormSchema.safeParse({
        client_id: validUuid,
        title: 'Mariage Amine & Sarah',
        event_type: 'Mariage complet',
        event_date: getFutureDateIso(45),
        venue: 'Alger',
        agreed_price: '185000',
        status: 'planned',
      }).success,
    ).toBe(true);

    expect(
      eventFormSchema.safeParse({
        client_id: validUuid,
        title: 'Mariage Amine & Sarah',
        event_type: 'Mariage complet',
        event_date: getFutureDateIso(45),
        venue: 'Alger',
        agreed_price: -100,
        status: 'planned',
      }).success,
    ).toBe(false);
  });

  it('exige un slug URL strict sur les packages', () => {
    const basePkg = {
      name: 'Collection Or',
      slug: 'collection-or',
      description: 'Reportage photo et film cinématographique complet.',
      indicative_price: 185000,
      duration_hours: 12,
      estimated_photos: 700,
      includes_video: true,
      features_text: 'Reportage complet',
      is_active: true,
      sort_order: 1,
    };
    expect(packageFormSchema.safeParse(basePkg).success).toBe(true);
    expect(
      packageFormSchema.safeParse({ ...basePkg, slug: 'Collection Or !' })
        .success,
    ).toBe(false);
  });

  it('exige un montant strictement positif pour les paiements manuels', () => {
    const basePay = {
      client_id: validUuid,
      event_id: validUuid,
      amount: 50000,
      payment_date: '2026-12-20',
      method: 'ccp',
      status: 'paid',
    };
    expect(manualPaymentSchema.safeParse(basePay).success).toBe(true);
    expect(
      manualPaymentSchema.safeParse({ ...basePay, amount: 0 }).success,
    ).toBe(false);
    expect(
      manualPaymentSchema.safeParse({ ...basePay, method: 'card' }).success,
    ).toBe(false);
  });
});

