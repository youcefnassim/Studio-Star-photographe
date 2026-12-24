import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Eye, MapPin } from 'lucide-react';
import { routeBuilders } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { fetchClientEventsList } from '@/features/client/services/clientPortalService';
import { useI18n } from '@/hooks/useI18n';
import { formatPriceDZD } from '@/utils/format';
import { EVENT_STATUS_META, formatDateFr } from '@/utils/statusLabels';

export function ClientEventsPage() {
  const { locale, t } = useI18n();
  const { data: events, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['client-events'],
    queryFn: fetchClientEventsList,
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-border-light pb-5">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
          {t.client.eventsKicker}
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium text-obsidian sm:text-4xl">
          {t.client.eventsTitle}
        </h1>
      </div>

      {isLoading && <LoadingState rows={4} />}

      {isError && (
        <ErrorState
          description={
            error instanceof Error ? error.message : t.common.errorTitle
          }
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && events && events.length === 0 && (
        <EmptyState
          icon={<CalendarDays className="h-5 w-5" />}
          title={t.client.noEventTitle}
          description={t.client.noEventDesc}
        />
      )}

      {!isLoading && !isError && events && events.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2">
          {events.map((ev) => {
            const meta = EVENT_STATUS_META[ev.status];
            return (
              <article
                key={ev.id}
                className="flex flex-col justify-between rounded-md border border-border-light bg-white p-6 shadow-editorial"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-[0.14em] uppercase text-champagne-deep">
                      {ev.event_type}
                    </span>
                    <Badge tone={meta.tone}>{t.statuses.event[ev.status]}</Badge>
                  </div>

                  <h2 className="mt-3 font-display text-2xl font-medium text-obsidian">
                    {ev.title}
                  </h2>

                  <div className="mt-3 space-y-1.5 text-sm text-stone-gray">
                    <p className="inline-flex items-center gap-2">
                      <CalendarDays className="h-4 w-4 text-champagne-deep" />
                      {formatDateFr(ev.event_date, locale)}
                      {ev.start_time ? ` · ${ev.start_time.slice(0, 5)}` : ''}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-champagne-deep" />
                      {ev.venue}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-border-light pt-4">
                  <span className="text-xs font-medium text-obsidian">
                    {t.client.agreedFeeLabel}{' '}
                    {formatPriceDZD(ev.agreed_price, locale)}
                  </span>
                  <Link to={routeBuilders.clientEventDetail(ev.id)}>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                    >
                      {t.client.viewBtn}
                    </Button>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

