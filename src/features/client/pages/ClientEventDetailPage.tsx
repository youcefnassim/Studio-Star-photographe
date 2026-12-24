import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  CalendarDays,
  CreditCard,
  FileText,
  FolderOpen,
  MapPin,
} from 'lucide-react';
import { ROUTES, routeBuilders } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { StatCard } from '@/components/ui/StatCard';
import { fetchClientEventDetail } from '@/features/client/services/clientPortalService';
import { EventContractModal } from '@/features/events/components/EventContractModal';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { formatPriceDZD } from '@/utils/format';
import {
  EVENT_STATUS_META,
  formatDateFr,
  PAYMENT_STATUS_META,
} from '@/utils/statusLabels';

export function ClientEventDetailPage() {
  const { eventId = '' } = useParams<{ eventId: string }>();
  const { clientMemberships } = useAuth();
  const { locale, t } = useI18n();
  const [contractOpen, setContractOpen] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['client-event-detail', eventId],
    queryFn: () => fetchClientEventDetail(eventId),
    enabled: Boolean(eventId),
  });

  if (isLoading) return <LoadingState rows={4} />;

  if (isError || !data) {
    return (
      <ErrorState
        description={
          error instanceof Error ? error.message : t.common.errorTitle
        }
        onRetry={() => void refetch()}
      />
    );
  }

  const { event, albums, payments, financialSummary } = data;
  const meta = EVENT_STATUS_META[event.status];

  return (
    <div className="space-y-8">
      <div className="border-b border-border-light pb-6">
        <Link
          to={ROUTES.CLIENT_EVENTS}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-gray hover:text-obsidian"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          {t.client.backEvents}
        </Link>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-medium text-obsidian sm:text-4xl">
              {event.title}
            </h1>
            <Badge tone={meta.tone}>{t.statuses.event[event.status]}</Badge>
          </div>

          <Button
            variant="outline"
            size="sm"
            leftIcon={<FileText className="h-4 w-4" />}
            onClick={() => setContractOpen(true)}
          >
            {t.adminNav.contracts}
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap gap-5 text-sm text-stone-gray">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4 text-champagne-deep" />
            {formatDateFr(event.event_date, locale)}
            {event.start_time ? ` · ${event.start_time.slice(0, 5)}` : ''}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-champagne-deep" />
            {event.venue}
          </span>
        </div>
      </div>

      {/* Résumé financier client (sans notes internes) */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label={t.client.agreedPrice}
          value={formatPriceDZD(financialSummary.agreed_price, locale)}
          icon={<CreditCard className="h-4 w-4" />}
        />
        <StatCard
          label={t.client.totalPaid}
          value={formatPriceDZD(financialSummary.total_paid, locale)}
          icon={<CreditCard className="h-4 w-4" />}
          accent="success"
        />
        <StatCard
          label={t.client.remainingBalance}
          value={formatPriceDZD(financialSummary.remaining_balance, locale)}
          icon={<CreditCard className="h-4 w-4" />}
          accent={
            financialSummary.remaining_balance > 0 ? 'warning' : 'success'
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-champagne-deep" />
              {t.client.publishedAlbumsCount} ({albums.length})
            </CardTitle>
            <CardDescription>{t.client.publishedAlbumsDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            {albums.length === 0 ? (
              <EmptyState
                title={t.client.noAlbumTitle}
                description={t.client.noAlbumDesc}
              />
            ) : (
              <ul className="space-y-3">
                {albums.map((album) => (
                  <li
                    key={album.id}
                    className="flex items-center justify-between gap-3 rounded-sm border border-border-light p-3.5"
                  >
                    <div>
                      <p className="font-medium text-obsidian">{album.title}</p>
                      <p className="text-xs text-stone-gray">
                        {t.client.publishedOn} {formatDateFr(album.published_at, locale)}
                      </p>
                    </div>
                    <Link to={routeBuilders.clientAlbumDetail(album.id)}>
                      <Button variant="champagne" size="sm">
                        {t.common.open}
                      </Button>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-champagne-deep" />
              {t.client.paymentsTitle}
            </CardTitle>
            <CardDescription>{t.client.paymentsDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            {payments.length === 0 ? (
              <EmptyState
                title={t.client.noPaymentsTitle}
                description={t.client.noPaymentsDesc}
              />
            ) : (
              <ul className="divide-y divide-border-light text-sm">
                {payments.map((pay) => (
                  <li
                    key={pay.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="font-semibold text-obsidian">
                        {formatPriceDZD(pay.amount, locale)} ·{' '}
                        {t.statuses.paymentMethod[pay.method]}
                      </p>
                      <p className="text-xs text-stone-gray">
                        {formatDateFr(pay.payment_date, locale)}
                        {pay.reference ? ` · ${pay.reference}` : ''}
                      </p>
                    </div>
                    <Badge tone={PAYMENT_STATUS_META[pay.status].tone}>
                      {t.statuses.payment[pay.status]}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <EventContractModal
        open={contractOpen}
        onClose={() => setContractOpen(false)}
        readOnly
        initialData={{
          clientName: clientMemberships[0]?.coupleTitle ?? '',
          clientAddress: event.venue,
          eventNature: event.event_type,
          eventDate: event.event_date,
          timeFrom: event.start_time ? event.start_time.slice(0, 5) : '',
          shootingVenues: event.venue,
          totalAmountDzd: String(financialSummary.agreed_price),
          depositAmountDzd: String(financialSummary.total_paid),
        }}
      />
    </div>
  );
}

