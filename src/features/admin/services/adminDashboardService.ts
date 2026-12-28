import { hasStudioPermission } from '@/lib/permissions/roles';
import { requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError } from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type { StudioRole } from '@/types/domain.types';

type BookingRow = Database['public']['Tables']['bookings']['Row'];
type EventRow = Database['public']['Tables']['events']['Row'];
type AuditRow = Database['public']['Tables']['audit_logs']['Row'];

export interface AdminDashboardData {
  stats: {
    clientsCount: number | null;
    bookingsCount: number | null;
    pendingBookingsCount: number | null;
    upcomingEventsCount: number;
    completedEventsCount: number;
    publishedAlbumsCount: number;
    collectedRevenue: number | null;
    remainingBalance: number | null;
  };
  recentBookings: BookingRow[];
  upcomingEvents: EventRow[];
  recentActivity: AuditRow[];
  alerts: Array<{ id: string; title: string; detail: string; to: string }>;
}

export async function fetchAdminDashboardData(
  role: StudioRole | null,
  customPermissions?: readonly string[] | null,
): Promise<AdminDashboardData> {
  const supabase = requireSupabaseClient();
  const todayIso = new Date().toISOString().slice(0, 10);

  const canClients = hasStudioPermission(role, 'clients:read', customPermissions);
  const canBookings = hasStudioPermission(role, 'bookings:read', customPermissions);
  const canPayments = hasStudioPermission(role, 'payments:read', customPermissions);
  const canAudit = hasStudioPermission(role, 'audit_logs:read', customPermissions);

  try {
    const [
      clientsRes,
      bookingsRes,
      eventsRes,
      albumsRes,
      paymentsRes,
      auditRes,
    ] = await Promise.all([
      canClients
        ? supabase
            .from('clients')
            .select('id', { count: 'exact', head: true })
            .eq('is_archived', false)
        : Promise.resolve({ count: null, error: null }),
      canBookings
        ? supabase
            .from('bookings')
            .select('*')
            .order('created_at', { ascending: false })
        : Promise.resolve({ data: null, error: null }),
      supabase
        .from('events')
        .select('*')
        .eq('is_archived', false)
        .order('event_date', { ascending: true }),
      supabase
        .from('albums')
        .select('id, status')
        .eq('status', 'published'),
      canPayments
        ? supabase.from('payments').select('event_id, amount, status')
        : Promise.resolve({ data: null, error: null }),
      canAudit
        ? supabase
            .from('audit_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(8)
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (clientsRes.error) throw clientsRes.error;
    if (bookingsRes.error) throw bookingsRes.error;
    if (eventsRes.error) throw eventsRes.error;
    if (albumsRes.error) throw albumsRes.error;
    if (paymentsRes.error) throw paymentsRes.error;
    if (auditRes.error) throw auditRes.error;

    const allEvents = eventsRes.data ?? [];
    const upcomingEvents = allEvents.filter(
      (ev) => ev.event_date >= todayIso && ev.status !== 'cancelled' && ev.status !== 'completed',
    );
    const completedEvents = allEvents.filter((ev) => ev.status === 'completed');

    const allBookings = bookingsRes.data ?? [];
    const pendingBookings = allBookings.filter((b) => b.status === 'pending');

    let collectedRevenue: number | null = null;
    let remainingBalance: number | null = null;

    if (canPayments && paymentsRes.data) {
      const paidByEvent = new Map<string, number>();
      let totalPaid = 0;

      for (const p of paymentsRes.data) {
        if (p.status === 'paid') {
          const amt = Number(p.amount) || 0;
          totalPaid += amt;
          paidByEvent.set(p.event_id, (paidByEvent.get(p.event_id) ?? 0) + amt);
        }
      }

      collectedRevenue = totalPaid;
      remainingBalance = allEvents
        .filter((ev) => ev.status !== 'cancelled')
        .reduce((acc, ev) => {
          const paidForEvent = paidByEvent.get(ev.id) ?? 0;
          return acc + Math.max(0, Number(ev.agreed_price) - paidForEvent);
        }, 0);
    }

    const alerts: AdminDashboardData['alerts'] = [];
    if (pendingBookings.length > 0) {
      alerts.push({
        id: 'pending-bookings',
        title: `${pendingBookings.length} réservation(s) en attente`,
        detail: 'Des demandes attendent un premier contact ou une qualification.',
        to: '/admin/bookings',
      });
    }
    if (remainingBalance !== null && remainingBalance > 0) {
      alerts.push({
        id: 'remaining-balance',
        title: 'Soldes clients restants à percevoir',
        detail: 'Suivez les règlements en attente depuis le module Paiements.',
        to: '/admin/payments',
      });
    }

    return {
      stats: {
        clientsCount: canClients ? (clientsRes.count ?? 0) : null,
        bookingsCount: canBookings ? allBookings.length : null,
        pendingBookingsCount: canBookings ? pendingBookings.length : null,
        upcomingEventsCount: upcomingEvents.length,
        completedEventsCount: completedEvents.length,
        publishedAlbumsCount: albumsRes.data?.length ?? 0,
        collectedRevenue,
        remainingBalance,
      },
      recentBookings: allBookings.slice(0, 5),
      upcomingEvents: upcomingEvents.slice(0, 5),
      recentActivity: auditRes.data ?? [],
      alerts,
    };
  } catch (err) {
    throw normalizeServiceError(
      err,
      'Impossible de charger les indicateurs du tableau de bord.',
    );
  }
}

