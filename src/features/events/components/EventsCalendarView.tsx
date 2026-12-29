import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { routeBuilders } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { EventWithClient } from '@/features/events/services/adminEventsService';
import { useI18n } from '@/hooks/useI18n';
import { LOCALE_META } from '@/i18n/types';
import type { EventStatus } from '@/types/domain.types';
import { getLocalIsoDate } from '@/utils/format';
import { EVENT_STATUS_META, formatDateFr } from '@/utils/statusLabels';

interface EventsCalendarViewProps {
  events: EventWithClient[];
  defaultView?: 'month' | 'week';
  compact?: boolean;
}

const STATUS_DOT: Record<EventStatus, string> = {
  planned: 'bg-champagne',
  in_progress: 'bg-warning',
  editing: 'bg-beige',
  published: 'bg-success',
  completed: 'bg-stone-gray',
  cancelled: 'bg-danger',
};

function startOfWeekMonday(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return d;
}

function addDays(date: Date, delta: number): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + delta);
  return d;
}

export function EventsCalendarView({
  events,
  defaultView = 'month',
  compact = false,
}: EventsCalendarViewProps) {
  const { locale, t } = useI18n();
  const intlLocale = LOCALE_META[locale].intlLocale;
  const today = new Date();

  const [viewMode, setViewMode] = useState<'month' | 'week'>(defaultView);
  const [cursor, setCursor] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), today.getDate()),
  );

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;

  const weekdays = useMemo(() => {
    const baseMonday = new Date(2024, 0, 1);
    const formatter = new Intl.DateTimeFormat(intlLocale, { weekday: 'short' });
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(baseMonday);
      d.setDate(baseMonday.getDate() + i);
      return formatter.format(d);
    });
  }, [intlLocale]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, EventWithClient[]>();
    for (const ev of events) {
      const list = map.get(ev.event_date) ?? [];
      list.push(ev);
      map.set(ev.event_date, list);
    }
    return map;
  }, [events]);

  const todayIso = getLocalIsoDate(today);
  const weekStart = startOfWeekMonday(cursor);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekEnd = weekDays[6];
  const periodStartIso =
    viewMode === 'month'
      ? getLocalIsoDate(new Date(year, month, 1))
      : getLocalIsoDate(weekStart);
  const periodEndIso =
    viewMode === 'month'
      ? getLocalIsoDate(new Date(year, month, daysInMonth))
      : getLocalIsoDate(weekEnd);

  const headingLabel =
    viewMode === 'month'
      ? new Date(year, month, 1).toLocaleDateString(intlLocale, {
          month: 'long',
          year: 'numeric',
        })
      : `${weekStart.toLocaleDateString(intlLocale, {
          day: '2-digit',
          month: 'short',
        })} — ${weekEnd.toLocaleDateString(intlLocale, {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })}`;

  const cells: Array<{ day: number | null; iso?: string }> = [];
  if (viewMode === 'month') {
    for (let i = 0; i < firstDayOffset; i += 1) {
      cells.push({ day: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateObj = new Date(year, month, d);
      cells.push({ day: d, iso: getLocalIsoDate(dateObj) });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null });
    }
  } else {
    for (const d of weekDays) {
      cells.push({ day: d.getDate(), iso: getLocalIsoDate(d) });
    }
  }

  const periodEvents = useMemo(
    () =>
      events
        .filter(
          (ev) => ev.event_date >= periodStartIso && ev.event_date <= periodEndIso,
        )
        .sort((a, b) => a.event_date.localeCompare(b.event_date)),
    [events, periodStartIso, periodEndIso],
  );

  const handlePrev = () => {
    if (viewMode === 'month') {
      setCursor(new Date(year, month - 1, 1));
    } else {
      setCursor(addDays(cursor, -7));
    }
  };

  const handleNext = () => {
    if (viewMode === 'month') {
      setCursor(new Date(year, month + 1, 1));
    } else {
      setCursor(addDays(cursor, 7));
    }
  };

  const handleToday = () => {
    setCursor(new Date(today.getFullYear(), today.getMonth(), today.getDate()));
  };

  return (
    <div className="overflow-hidden rounded-md border border-border-light bg-white shadow-editorial">
      {/* Barre supérieure */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-light bg-ivory/65 px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-xl font-medium capitalize text-obsidian sm:text-2xl">
            {headingLabel}
          </h2>
          <div className="inline-flex rounded-sm border border-border-light bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`rounded-xs px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                viewMode === 'month'
                  ? 'bg-obsidian text-champagne'
                  : 'text-stone-gray hover:text-obsidian'
              }`}
            >
              {t.adminDashboard.calendarMonth}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`rounded-xs px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                viewMode === 'week'
                  ? 'bg-obsidian text-champagne'
                  : 'text-stone-gray hover:text-obsidian'
              }`}
            >
              {t.adminDashboard.calendarWeek}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePrev}
            aria-label={t.common.previous}
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={handleToday}>
            {t.adminDashboard.calendarToday}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleNext}
            aria-label={t.common.next}
          >
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </Button>
        </div>
      </div>

      {/* En-tête jours */}
      <div className="grid grid-cols-7 border-b border-border-light bg-ivory/40 text-center text-[10px] font-semibold tracking-[0.12em] uppercase text-stone-gray sm:text-[11px]">
        {weekdays.map((d, idx) => (
          <div key={`${d}-${idx}`} className="py-2.5">
            {d}
          </div>
        ))}
      </div>

      {/* Grille Mois / Semaine */}
      <div className="grid grid-cols-7">
        {cells.map((cell, idx) => {
          const isEndOfRow = (idx + 1) % 7 === 0;
          const borderClass = `${isEndOfRow ? '' : 'border-e '}border-b border-border-light`;

          if (!cell.day || !cell.iso) {
            return (
              <div
                key={`empty-${idx}`}
                className={`${compact ? 'min-h-16 sm:min-h-22' : 'min-h-20 sm:min-h-28'} bg-ivory/25 ${borderClass}`}
              />
            );
          }

          const dayEvents = eventsByDate.get(cell.iso) ?? [];
          const isToday = cell.iso === todayIso;
          const cellHeight =
            viewMode === 'week'
              ? 'min-h-28 sm:min-h-40'
              : compact
                ? 'min-h-16 sm:min-h-22'
                : 'min-h-20 sm:min-h-28';

          return (
            <div
              key={cell.iso}
              className={`${cellHeight} p-1 sm:p-2 ${borderClass} ${
                isToday ? 'bg-champagne/10' : 'bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                    isToday ? 'bg-obsidian text-champagne' : 'text-obsidian/80'
                  }`}
                >
                  {cell.day}
                </span>
                {dayEvents.length > 0 && (
                  <span className="hidden text-[10px] font-semibold text-champagne-deep sm:inline">
                    {dayEvents.length}
                  </span>
                )}
              </div>

              <div className="mt-1 space-y-1">
                {dayEvents.map((ev) => {
                  const statusLabel = t.statuses.event[ev.status];
                  return (
                    <Link
                      key={ev.id}
                      to={routeBuilders.adminEventDetail(ev.id)}
                      title={`${ev.title} — ${ev.clientName} · ${ev.venue} (${statusLabel})`}
                      className="flex items-center gap-1 truncate rounded-xs border border-champagne/35 bg-obsidian px-1 py-0.5 text-[10px] font-medium text-champagne-soft transition-colors hover:border-champagne hover:bg-charcoal sm:px-1.5 sm:text-[11px]"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT[ev.status]}`}
                      />
                      <span className="truncate">
                        {ev.start_time ? `${ev.start_time.slice(0, 5)} ` : ''}
                        {ev.title}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Liste détaillée de la période (idéale sur mobile & lecture rapide des lieux/statuts) */}
      <div className="border-t border-border-light bg-ivory/45 px-4 py-3.5 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase text-stone-gray">
            <CalendarDays className="h-3.5 w-3.5 text-champagne-deep" />
            {t.adminDashboard.calendarPeriodEvents} ({periodEvents.length})
          </p>
        </div>

        {periodEvents.length === 0 ? (
          <p className="mt-2 text-xs text-stone-gray">
            {t.adminDashboard.calendarEmptyPeriod}
          </p>
        ) : (
          <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {periodEvents.map((ev) => {
              const meta = EVENT_STATUS_META[ev.status];
              return (
                <li key={`agenda-${ev.id}`}>
                  <Link
                    to={routeBuilders.adminEventDetail(ev.id)}
                    className="flex items-center justify-between gap-3 rounded-sm border border-border-light bg-white px-3 py-2 text-xs transition-colors hover:border-champagne"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-obsidian">
                        {ev.title}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-stone-gray">
                        <span>
                          {formatDateFr(ev.event_date, locale)}
                          {ev.start_time ? ` · ${ev.start_time.slice(0, 5)}` : ''}
                        </span>
                        <span className="inline-flex items-center gap-0.5 truncate">
                          <MapPin className="h-3 w-3 shrink-0 text-champagne-deep" />
                          {ev.venue}
                        </span>
                      </p>
                    </div>
                    <Badge tone={meta.tone} className="shrink-0 text-[10px]">
                      {t.statuses.event[ev.status]}
                    </Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
