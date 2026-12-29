import type { BadgeTone } from '@/components/ui/Badge';
import { LOCALE_META, type SupportedLocale } from '@/i18n/types';
import type {
  AlbumStatus,
  BookingStatus,
  ClientUserRelationship,
  EventStatus,
  InvitationStatus,
  PaymentMethod,
  PaymentStatus,
} from '@/types/domain.types';

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; tone: BadgeTone }
> = {
  pending: { label: 'En attente', tone: 'warning' },
  contacted: { label: 'Contacté', tone: 'champagne' },
  confirmed: { label: 'Confirmée', tone: 'success' },
  rejected: { label: 'Refusée', tone: 'danger' },
  cancelled: { label: 'Annulée', tone: 'neutral' },
};

export const EVENT_STATUS_META: Record<
  EventStatus,
  { label: string; tone: BadgeTone }
> = {
  planned: { label: 'Planifié', tone: 'champagne' },
  in_progress: { label: 'En cours', tone: 'warning' },
  editing: { label: 'En montage', tone: 'ivory' },
  published: { label: 'Publié', tone: 'success' },
  completed: { label: 'Terminé', tone: 'obsidian' },
  cancelled: { label: 'Annulé', tone: 'danger' },
};

export const ALBUM_STATUS_META: Record<
  AlbumStatus,
  { label: string; tone: BadgeTone }
> = {
  draft: { label: 'Brouillon', tone: 'warning' },
  published: { label: 'Publié', tone: 'success' },
  archived: { label: 'Archivé', tone: 'neutral' },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; tone: BadgeTone }
> = {
  pending: { label: 'En attente', tone: 'warning' },
  paid: { label: 'Encaissé', tone: 'success' },
  cancelled: { label: 'Annulé', tone: 'neutral' },
  refunded: { label: 'Remboursé', tone: 'danger' },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Espèces',
  bank_transfer: 'Virement bancaire',
  ccp: 'CCP',
  other: 'Autre',
};

export const INVITATION_STATUS_META: Record<
  InvitationStatus,
  { label: string; tone: BadgeTone }
> = {
  pending: { label: 'En attente', tone: 'warning' },
  accepted: { label: 'Acceptée', tone: 'success' },
  revoked: { label: 'Révoquée', tone: 'danger' },
  expired: { label: 'Expirée', tone: 'neutral' },
};

export const CLIENT_RELATIONSHIP_LABELS: Record<ClientUserRelationship, string> = {
  primary: 'Contact principal',
  partner: 'Partenaire',
  family: 'Famille / Invité',
};

export function formatDateFr(
  value: string | null | undefined,
  locale: SupportedLocale = 'fr',
): string {
  if (!value) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  let date: Date;
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    date = new Date(year, month - 1, day);
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return '—';
    }
  } else {
    date = new Date(value);
  }
  if (Number.isNaN(date.getTime())) return '—';
  const intl = LOCALE_META[locale].intlLocale;
  return date.toLocaleDateString(intl, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
