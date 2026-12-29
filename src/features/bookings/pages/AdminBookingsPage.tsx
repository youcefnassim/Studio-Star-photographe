import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRightCircle,
  CalendarCheck2,
  Download,
  Eye,
  Mail,
  Phone,
  Search,
} from 'lucide-react';
import { downloadCsvFile } from '@/utils/csvExport';
import { routeBuilders } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { Input, Label, Textarea } from '@/components/ui/FormControls';
import {
  LuxurySelect,
  type LuxurySelectOption,
} from '@/components/ui/LuxurySelect';
import { Modal } from '@/components/ui/Modal';
import { WhatsAppIcon } from '@/components/ui/SocialIcons';
import { buildWhatsAppUrl } from '@/utils/whatsapp';
import {
  convertBookingToEventRpc,
  fetchAdminBookings,
  updateBookingStatusAndNotes,
  type BookingRow,
} from '@/features/bookings/services/adminBookingsService';
import { fetchAdminPackages } from '@/features/packages/services/adminPackagesService';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';
import { hasStudioPermission } from '@/lib/permissions/roles';
import type { BookingStatus } from '@/types/domain.types';
import { formatPriceDZD } from '@/utils/format';
import { BOOKING_STATUS_META, formatDateFr } from '@/utils/statusLabels';

const STATUS_DOT: Record<BookingStatus | 'all', string> = {
  all: 'bg-champagne',
  pending: 'bg-warning',
  contacted: 'bg-champagne-deep',
  confirmed: 'bg-success',
  rejected: 'bg-danger',
  cancelled: 'bg-stone-gray',
};

export function AdminBookingsPage() {
  const { studioRole, studioPermissions } = useAuth();
  const { locale, t } = useI18n();
  const { notify } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const statusFilterOptions: LuxurySelectOption<BookingStatus | 'all'>[] = [
    { value: 'all', label: t.common.all, dotClassName: STATUS_DOT.all },
    { value: 'pending', label: t.statuses.booking.pending, dotClassName: STATUS_DOT.pending },
    { value: 'contacted', label: t.statuses.booking.contacted, dotClassName: STATUS_DOT.contacted },
    { value: 'confirmed', label: t.statuses.booking.confirmed, dotClassName: STATUS_DOT.confirmed },
    { value: 'rejected', label: t.statuses.booking.rejected, dotClassName: STATUS_DOT.rejected },
    { value: 'cancelled', label: t.statuses.booking.cancelled, dotClassName: STATUS_DOT.cancelled },
  ];

  const bookingStatusOptions: LuxurySelectOption<BookingStatus>[] = [
    { value: 'pending', label: t.statuses.booking.pending, dotClassName: STATUS_DOT.pending },
    { value: 'contacted', label: t.statuses.booking.contacted, dotClassName: STATUS_DOT.contacted },
    { value: 'confirmed', label: t.statuses.booking.confirmed, dotClassName: STATUS_DOT.confirmed },
    { value: 'rejected', label: t.statuses.booking.rejected, dotClassName: STATUS_DOT.rejected },
    { value: 'cancelled', label: t.statuses.booking.cancelled, dotClassName: STATUS_DOT.cancelled },
  ];

  const canWrite = hasStudioPermission(studioRole, 'bookings:write', studioPermissions);
  const canConvert =
    canWrite &&
    hasStudioPermission(studioRole, 'events:write', studioPermissions);

  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<BookingRow | null>(null);
  const [editStatus, setEditStatus] = useState<BookingStatus>('pending');
  const [editNotes, setEditNotes] = useState('');

  const [convertTarget, setConvertTarget] = useState<BookingRow | null>(null);
  const [convertTitle, setConvertTitle] = useState('');
  const [convertPrice, setConvertPrice] = useState('0');
  const [convertTime, setConvertTime] = useState('');

  const { data: bookings, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-bookings', statusFilter, search],
    queryFn: () => fetchAdminBookings({ status: statusFilter, search }),
  });

  const { data: packages } = useQuery({
    queryKey: ['admin-packages'],
    queryFn: fetchAdminPackages,
  });

  const packageMap = new Map((packages ?? []).map((p) => [p.id, p]));

  const updateMutation = useMutation({
    mutationFn: updateBookingStatusAndNotes,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      setSelectedBooking(null);
      notify({
        tone: 'success',
        title: 'Réservation mise à jour',
        description: 'Statut et notes internes enregistrés.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Mise à jour impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const convertMutation = useMutation({
    mutationFn: convertBookingToEventRpc,
    onSuccess: (newEventId) => {
      queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['admin-events'] });
      queryClient.invalidateQueries({ queryKey: ['admin-events-for-contract'] });
      queryClient.invalidateQueries({ queryKey: ['booked-event-dates'] });
      queryClient.invalidateQueries({ queryKey: ['admin-clients'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      setConvertTarget(null);
      notify({
        tone: 'success',
        title: 'Événement créé',
        description: 'La réservation a été convertie en événement contractuel.',
      });
      navigate(routeBuilders.adminEventDetail(newEventId));
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Conversion échouée',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const openDetail = (booking: BookingRow) => {
    setSelectedBooking(booking);
    setEditStatus(booking.status);
    setEditNotes(booking.internal_notes ?? '');
  };

  const openConvert = (booking: BookingRow) => {
    const linkedPkg = booking.package_id ? packageMap.get(booking.package_id) : null;
    const defaultPrice =
      linkedPkg?.indicative_price ?? booking.estimated_budget ?? 0;
    const coupleLabel = booking.partner_name
      ? `${booking.full_name} & ${booking.partner_name}`
      : booking.full_name;
    setConvertTarget(booking);
    setConvertTitle(`${booking.event_type} — ${coupleLabel}`);
    setConvertPrice(String(defaultPrice));
    setConvertTime('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            Demandes Publiques
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian">
            Réservations
          </h1>
        </div>
        {bookings && bookings.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={() =>
              downloadCsvFile({
                filename: `reservations-studiophotostar-${new Date().toISOString().slice(0, 10)}.csv`,
                headers: [
                  'Nom complet',
                  'Partenaire',
                  'Email',
                  'Téléphone',
                  'Type événement',
                  'Date souhaitée',
                  'Lieu / Wilaya',
                  'Budget estimé (DZD)',
                  'Statut',
                  'Reçue le',
                  'Message',
                ],
                rows: bookings.map((b) => [
                  b.full_name,
                  b.partner_name ?? '',
                  b.email,
                  b.phone,
                  b.event_type,
                  formatDateFr(b.event_date),
                  b.venue,
                  b.estimated_budget ?? '',
                  BOOKING_STATUS_META[b.status]?.label ?? b.status,
                  formatDateFr(b.created_at),
                  b.message ?? '',
                ]),
              })
            }
          >
            Exporter CSV
          </Button>
        )}
      </div>

      {/* Filtres */}
      <div className="flex flex-col gap-3 rounded-xl border border-border-light bg-white/80 p-3 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-champagne-deep" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher nom, email ou lieu..."
            className="rounded-full ps-10"
          />
        </div>

        <LuxurySelect
          pill
          value={statusFilter}
          options={statusFilterOptions}
          onChange={setStatusFilter}
          className="sm:w-56"
        />
      </div>

      {isLoading && <LoadingState rows={5} />}

      {isError && (
        <ErrorState
          description={
            error instanceof Error
              ? error.message
              : 'Impossible de charger les réservations.'
          }
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && bookings && bookings.length === 0 && (
        <EmptyState
          icon={<CalendarCheck2 className="h-5 w-5" />}
          title="Aucune réservation correspondante"
          description="Aucune demande ne correspond aux filtres sélectionnés."
        />
      )}

      {!isLoading && !isError && bookings && bookings.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-border-light bg-white shadow-editorial">
          <table className="w-full min-w-[780px] text-start text-sm">
            <thead className="border-b border-border-light bg-ivory/70 text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-gray">
              <tr>
                <th className="px-4 py-3.5 text-start">Client / Couple</th>
                <th className="px-4 py-3.5 text-start">Événement &amp; Lieu</th>
                <th className="px-4 py-3.5 text-start">Date</th>
                <th className="px-4 py-3.5 text-start">Formule / Budget</th>
                <th className="px-4 py-3.5 text-start">Statut</th>
                <th className="px-4 py-3.5 text-end">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light">
              {bookings.map((booking) => {
                const meta = BOOKING_STATUS_META[booking.status];
                const linkedPkg = booking.package_id
                  ? packageMap.get(booking.package_id)
                  : null;
                return (
                  <tr key={booking.id} className="hover:bg-ivory/40">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-obsidian">
                        {booking.full_name}
                        {booking.partner_name ? ` & ${booking.partner_name}` : ''}
                      </p>
                      <p className="mt-0.5 text-xs text-stone-gray">
                        {booking.email} · {booking.phone}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-obsidian">{booking.event_type}</p>
                      <p className="text-xs text-stone-gray">{booking.venue}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-obsidian">
                      {formatDateFr(booking.event_date, locale)}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-medium text-obsidian">
                        {linkedPkg?.name || booking.requested_package_note || 'Sur mesure'}
                      </p>
                      {booking.estimated_budget !== null && (
                        <p className="text-stone-gray">
                          Budget : {formatPriceDZD(booking.estimated_budget, locale)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={meta.tone}>
                        {t.statuses.booking[booking.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-end">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                          onClick={() => openDetail(booking)}
                        >
                          Détails
                        </Button>
                        {canConvert &&
                          !['rejected', 'cancelled', 'confirmed'].includes(booking.status) && (
                            <Button
                              variant="champagne"
                              size="sm"
                              leftIcon={<ArrowRightCircle className="h-3.5 w-3.5" />}
                              onClick={() => openConvert(booking)}
                            >
                              Convertir
                            </Button>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Détail & Qualification */}
      <Modal
        open={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title="Détail de la demande"
        description={
          selectedBooking
            ? `Reçue le ${formatDateFr(selectedBooking.created_at, locale)}`
            : undefined
        }
      >
        {selectedBooking && (
          <div className="space-y-5">
            <div className="grid gap-4 rounded-sm border border-border-light bg-ivory p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs uppercase text-stone-gray">Demandeur</p>
                <p className="font-semibold text-obsidian">
                  {selectedBooking.full_name}
                  {selectedBooking.partner_name
                    ? ` & ${selectedBooking.partner_name}`
                    : ''}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase text-stone-gray">Contact direct</p>
                <div className="mt-1 flex flex-wrap gap-3 text-xs">
                  <a
                    href={`mailto:${selectedBooking.email}`}
                    className="inline-flex items-center gap-1 text-champagne-deep underline"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {selectedBooking.email}
                  </a>
                  <a
                    href={`tel:${selectedBooking.phone}`}
                    className="inline-flex items-center gap-1 text-obsidian underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {selectedBooking.phone}
                  </a>
                  <a
                    href={buildWhatsAppUrl(
                      selectedBooking.phone,
                      `Bonjour ${selectedBooking.full_name}, c’est Studio Photostar concernant votre demande pour « ${selectedBooking.event_type} » le ${formatDateFr(selectedBooking.event_date)} (${selectedBooking.venue}).`,
                    )}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#25D366]/45 bg-[#25D366]/10 px-2.5 py-0.5 font-semibold text-obsidian transition-colors hover:bg-[#25D366]/20"
                  >
                    <WhatsAppIcon className="h-3.5 w-3.5 text-[#25D366]" />
                    WhatsApp
                  </a>
                </div>
              </div>
              <div>
                <p className="text-xs uppercase text-stone-gray">Événement</p>
                <p className="font-medium">
                  {selectedBooking.event_type} · {formatDateFr(selectedBooking.event_date)}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase text-stone-gray">Lieu</p>
                <p className="font-medium">{selectedBooking.venue}</p>
              </div>
            </div>

            {selectedBooking.message && (
              <div>
                <Label>Message du client</Label>
                <p className="mt-1.5 rounded-sm border border-border-light bg-white p-3.5 text-sm leading-relaxed text-obsidian/85">
                  {selectedBooking.message}
                </p>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="booking-status">Statut de la demande</Label>
                <LuxurySelect
                  id="booking-status"
                  value={editStatus}
                  disabled={!canWrite}
                  options={bookingStatusOptions}
                  onChange={setEditStatus}
                  className="mt-1.5"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="booking-notes">Notes internes studio</Label>
              <Textarea
                id="booking-notes"
                value={editNotes}
                disabled={!canWrite}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Compte-rendu d'appel, disponibilité confirmée..."
                className="mt-1.5"
              />
            </div>

            {canWrite && (
              <div className="flex flex-wrap justify-end gap-3 border-t border-border-light pt-4">
                <Button
                  variant="outline"
                  onClick={() => setSelectedBooking(null)}
                >
                  Fermer
                </Button>
                <Button
                  variant="champagne"
                  isLoading={updateMutation.isPending}
                  onClick={() =>
                    updateMutation.mutate({
                      bookingId: selectedBooking.id,
                      status: editStatus,
                      internalNotes: editNotes.trim() || null,
                    })
                  }
                >
                  Enregistrer les modifications
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Modal Conversion Réservation -> Événement */}
      <Modal
        open={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title="Convertir en événement contractuel"
        description="Crée ou réutilise automatiquement le dossier couple et fige le prix convenu sur l'événement."
        size="md"
      >
        {convertTarget && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const price = Number(convertPrice);
              if (!Number.isFinite(price) || price < 0) return;
              convertMutation.mutate({
                bookingId: convertTarget.id,
                agreedPrice: price,
                eventTitle: convertTitle,
                startTime: convertTime || undefined,
              });
            }}
          >
            <div>
              <Label htmlFor="convert-title">Nom de l’événement *</Label>
              <Input
                id="convert-title"
                required
                value={convertTitle}
                onChange={(e) => setConvertTitle(e.target.value)}
                className="mt-1.5"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="convert-price">Prix convenu figé (DA) *</Label>
                <Input
                  id="convert-price"
                  type="number"
                  min="0"
                  step="500"
                  required
                  value={convertPrice}
                  onChange={(e) => setConvertPrice(e.target.value)}
                  className="mt-1.5"
                />
              </div>

              <div>
                <Label htmlFor="convert-time">Heure de début (optionnel)</Label>
                <Input
                  id="convert-time"
                  type="time"
                  value={convertTime}
                  onChange={(e) => setConvertTime(e.target.value)}
                  className="mt-1.5"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-border-light pt-4">
              <Button
                variant="outline"
                onClick={() => setConvertTarget(null)}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                variant="champagne"
                isLoading={convertMutation.isPending}
              >
                Créer l’événement
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

