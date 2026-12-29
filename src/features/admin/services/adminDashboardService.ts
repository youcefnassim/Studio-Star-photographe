import { hasStudioPermission } from '@/lib/permissions/roles';
import { requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError } from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type { StudioRole } from '@/types/domain.types';
import { getLocalIsoDate } from '@/utils/format';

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
  const todayIso = getLocalIsoDate();

  const canClients = hasStudioPermission(role, 'clients:read', customPermissions);
  const canBookings = hasStudioPermission(role, 'bookings:read', customPermissions);
  const canPayments = hasStudioPermission(role, 'payments:read', customPermissions);

  try {
    const [kpisRes, clientsRes, bookingsRes, eventsRes] = await Promise.all([
      supabase.rpc('get_admin_dashboard_kpis', { p_today: todayIso }),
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
            .limit(5)
        : Promise.resolve({ data: null, error: null }),
      supabase
        .from('events')
        .select('*')
        .eq('is_archived', false)
        .gte('event_date', todayIso)
        .not('status', 'in', '(cancelled,completed)')
        .order('event_date', { ascending: true })
        .limit(5),
    ]);

    if (kpisRes.error) throw kpisRes.error;
    if (clientsRes.error) throw clientsRes.error;
    if (bookingsRes.error) throw bookingsRes.error;
    if (eventsRes.error) throw eventsRes.error;

    const kpi = kpisRes.data?.[0];
    const pendingBookingsCount = canBookings
      ? Number(kpi?.pending_bookings_count ?? 0)
      : null;
    const collectedRevenue = canPayments
      ? Number(kpi?.collected_revenue ?? 0)
      : null;
    const remainingBalance = canPayments
      ? Number(kpi?.remaining_balance ?? 0)
      : null;

    const alerts: AdminDashboardData['alerts'] = [];
    if (pendingBookingsCount !== null && pendingBookingsCount > 0) {
      alerts.push({
        id: 'pending-bookings',
        title: `${pendingBookingsCount} réservation(s) en attente`,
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
        bookingsCount: canBookings ? Number(kpi?.bookings_count ?? 0) : null,
        pendingBookingsCount,
        upcomingEventsCount: Number(kpi?.upcoming_events_count ?? 0),
        completedEventsCount: Number(kpi?.completed_events_count ?? 0),
        publishedAlbumsCount: Number(kpi?.published_albums_count ?? 0),
        collectedRevenue,
        remainingBalance,
      },
      recentBookings: bookingsRes.data ?? [],
      upcomingEvents: eventsRes.data ?? [],
      recentActivity: [],
      alerts,
    };
  } catch (err) {
    throw normalizeServiceError(
      err,
      'Impossible de charger les indicateurs du tableau de bord.',
    );
  }
}

