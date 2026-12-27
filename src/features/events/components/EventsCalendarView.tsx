import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { routeBuilders } from '@/app/router/routes';
import { Button } from '@/components/ui/Button';
import type { EventWithClient } from '@/features/events/services/adminEventsService';
import { EVENT_STATUS_META } from '@/utils/statusLabels';

interface EventsCalendarViewProps {
  events: EventWithClient[];
}

const WEEKDAYS_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

function toIsoDate(year: number, monthZero: number, day: number): string {
  const mm = String(monthZero + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function EventsCalendarView({ events }: EventsCalendarViewProps) {
  const today = new Date();
  const [cursor, setCursor] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Lundi = 0 ... Dimanche = 6
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;

  const eventsByDate = useMemo(() => {
    const map = new Map<string, EventWithClient[]>();
    for (const ev of events) {
      const list = map.get(ev.event_date) ?? [];
      list.push(ev);
      map.set(ev.event_date, list);
    }
    return map;
  }, [events]);

  const monthLabel = cursor.toLocaleDateString('fr-FR', {
    month: 'long',
    year: 'numeric',
  });

  const todayIso = toIsoDate(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const cells: Array<{ day: number | null; iso?: string }> = [];
  for (let i = 0; i < firstDayOffset; i += 1) {
    cells.push({ day: null });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push({ day: d, iso: toIsoDate(year, month, d) });
  }

  return (
    <div className="overflow-hidden rounded-md border border-border-light bg-white shadow-editorial">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-light bg-ivory/60 px-4 py-3.5 sm:px-6">
        <h2 className="font-display text-xl font-medium capitalize text-obsidian sm:text-2xl">
          {monthLabel}
        </h2>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            aria-label="Mois précédent"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              setCursor(new Date(today.getFullYear(), today.getMonth(), 1))
            }
          >
            Aujourd’hui
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            aria-label="Mois suivant"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-border-light bg-ivory/40 text-center text-[10px] font-semibold tracking-[0.12em] uppercase text-stone-gray sm:text-[11px]">
        {WEEKDAYS_FR.map((d) => (
          <div key={d} className="py-2.5">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 divide-x divide-y divide-border-light">
        {cells.map((cell, idx) => {
          if (!cell.day || !cell.iso) {
            return (
              <div
                key={`empty-${idx}`}
                className="min-h-20 bg-ivory/25 sm:min-h-28"
              />
            );
          }

          const dayEvents = eventsByDate.get(cell.iso) ?? [];
          const isToday = cell.iso === todayIso;

          return (
            <div
              key={cell.iso}
              className={`min-h-20 p-1.5 sm:min-h-28 sm:p-2 ${
                isToday ? 'bg-champagne/10' : 'bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                    isToday
                      ? 'bg-obsidian text-champagne'
                      : 'text-obsidian/80'
                  }`}
                >
                  {cell.day}
                </span>
                {dayEvents.length > 0 && (
                  <span className="hidden text-[10px] font-medium text-champagne-deep sm:inline">
                    {dayEvents.length}
                  </span>
                )}
              </div>

              <div className="mt-1 space-y-1">
                {dayEvents.map((ev) => {
                  const meta = EVENT_STATUS_META[ev.status];
                  return (
                    <Link
                      key={ev.id}
                      to={routeBuilders.adminEventDetail(ev.id)}
                      title={`${ev.title} — ${ev.clientName} (${meta.label})`}
                      className="block truncate rounded-xs border border-champagne/40 bg-obsidian px-1.5 py-0.5 text-[10px] font-medium text-champagne-soft transition-colors hover:border-champagne hover:bg-charcoal sm:text-[11px]"
                    >
                      {ev.start_time ? `${ev.start_time.slice(0, 5)} ` : ''}
                      {ev.title}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

