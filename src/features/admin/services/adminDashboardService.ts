import { routeBuilders, ROUTES } from '@/app/router/routes';
import type { EventWithClient } from '@/features/events/services/adminEventsService';
import { hasStudioPermission } from '@/lib/permissions/roles';
import { requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError } from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type { AlbumStatus, BookingStatus, EventStatus, StudioRole } from '@/types/domain.types';
import { getLocalIsoDate } from '@/utils/format';

type BookingRow = Database['public']['Tables']['bookings']['Row'];
type EventRow = Database['public']['Tables']['events']['Row'];

export interface AdminDashboardAlert {
  id:
    | 'pending-bookings'
    | 'remaining-balance'
    | 'overpaid-warning'
    | 'unassigned-events'
    | 'draft-albums'
    | 'failed-media'
    | 'pending-invitations';
  severity: 'champagne' | 'warning' | 'danger';
  count: number;
  amount?: number;
  to: string;
}

export type DashboardActivityKind =
  | 'client'
  | 'booking'
  | 'media'
  | 'album'
  | 'payment';

export interface DashboardActivityItem {
  id: string;
  kind: DashboardActivityKind;
  title: string;
  detail: string;
  timestamp: string;
  to: string;
  amount?: number;
  status?: string;
}

export interface AdminDashboardFinancials {
  expectedRevenue: number;
  collectedRevenue: number;
  remainingBalance: number;
  overpaidAmount: number;
  paymentProgressPct: number;
}

export interface AdminDashboardData {
  stats: {
    clientsCount: number | null;
    bookingsCount: number | null;
    pendingBookingsCount: number | null;
    upcomingEventsCount: number;
    completedEventsCount: number;
    publishedAlbumsCount: number;
    financials: AdminDashboardFinancials | null;
  };
  recentBookings: BookingRow[];
  upcomingEvents: EventRow[];
  calendarEvents: EventWithClient[];
  recentActivity: DashboardActivityItem[];
  alerts: AdminDashboardAlert[];
}

export interface GlobalSearchResults {
  clients: Array<{ id: string; coupleTitle: string; email: string }>;
  events: Array<{ id: string; title: string; eventDate: string; status: EventStatus }>;
  albums: Array<{ id: string; title: string; status: AlbumStatus; eventId: string }>;
  bookings: Array<{ id: string; label: string; eventDate: string; status: BookingStatus }>;
  shopProducts: Array<{
    id: string;
    name: string;
    price: number;
    stockQuantity: number;
  }>;
  shopOrders: Array<{
    id: string;
    orderCode: string;
    customerName: string;
    totalAmount: number;
    status: Database['public']['Tables']['shop_orders']['Row']['status'];
  }>;
}

function sanitizeSearchPattern(raw: string): string {
  return raw.trim().replace(/[%_,()]/g, '');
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
  const canEventsAll = hasStudioPermission(role, 'events:read_all', customPermissions);
  const canEventsAssigned = hasStudioPermission(role, 'events:read_assigned', customPermissions);
  const canEvents = canEventsAll || canEventsAssigned;
  const canAlbums =
    canEvents || hasStudioPermission(role, 'media:organize', customPermissions);
  const canMedia =
    canAlbums || hasStudioPermission(role, 'media:upload', customPermissions);
  const canTeam = hasStudioPermission(role, 'team:manage', customPermissions);

  try {
    const [
      kpisRes,
      clientsCountRes,
      bookingsRes,
      upcomingEventsRes,
      calendarEventsRes,
      recentClientsRes,
      recentMediaRes,
      recentAlbumsRes,
      recentPaymentsRes,
    ] = await Promise.all([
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
            .order('updated_at', { ascending: false })
            .limit(6)
        : Promise.resolve({ data: [], error: null }),
      canEvents
        ? supabase
            .from('events')
            .select('*')
            .eq('is_archived', false)
            .gte('event_date', todayIso)
            .not('status', 'in', '(cancelled,completed)')
            .order('event_date', { ascending: true })
            .limit(5)
        : Promise.resolve({ data: [], error: null }),
      canEvents
        ? supabase
            .from('events')
            .select('*')
            .eq('is_archived', false)
            .neq('status', 'cancelled')
            .order('event_date', { ascending: true })
            .limit(200)
        : Promise.resolve({ data: [], error: null }),
      canClients
        ? supabase
            .from('clients')
            .select('id, couple_title, city, created_at')
            .eq('is_archived', false)
            .order('created_at', { ascending: false })
            .limit(5)
        : Promise.resolve({ data: [], error: null }),
      canMedia
        ? supabase
            .from('media')
            .select('id, original_filename, media_type, album_id, processing_status, created_at')
            .eq('is_archived', false)
            .order('created_at', { ascending: false })
            .limit(5)
        : Promise.resolve({ data: [], error: null }),
      canAlbums
        ? supabase
            .from('albums')
            .select('id, title, status, published_at, updated_at, event_id')
            .neq('status', 'archived')
            .order('updated_at', { ascending: false })
            .limit(5)
        : Promise.resolve({ data: [], error: null }),
      canPayments
        ? supabase
            .from('payments')
            .select('id, amount, method, status, event_id, client_id, payment_date, created_at')
            .order('created_at', { ascending: false })
            .limit(5)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (kpisRes.error) throw kpisRes.error;
    if (clientsCountRes.error) throw clientsCountRes.error;
    if (bookingsRes.error) throw bookingsRes.error;
    if (upcomingEventsRes.error) throw upcomingEventsRes.error;
    if (calendarEventsRes.error) throw calendarEventsRes.error;
    if (recentClientsRes.error) throw recentClientsRes.error;
    if (recentMediaRes.error) throw recentMediaRes.error;
    if (recentAlbumsRes.error) throw recentAlbumsRes.error;
    if (recentPaymentsRes.error) throw recentPaymentsRes.error;

    // Charger les noms de clients pour les événements du calendrier et les paiements récents
    const rawCalendarEvents = calendarEventsRes.data ?? [];
    const referencedClientIds = Array.from(
      new Set([
        ...rawCalendarEvents.map((e) => e.client_id),
        ...(recentPaymentsRes.data ?? []).map((p) => p.client_id),
      ]),
    );

    const clientMap = new Map<string, string>();
    if (referencedClientIds.length > 0 && canClients) {
      const clientsLookupRes = await supabase
        .from('clients')
        .select('id, couple_title')
        .in('id', referencedClientIds);
      if (clientsLookupRes.error) throw clientsLookupRes.error;
      for (const c of clientsLookupRes.data ?? []) {
        clientMap.set(c.id, c.couple_title);
      }
    }

    const calendarEvents: EventWithClient[] = rawCalendarEvents.map((ev) => ({
      ...ev,
      clientName: clientMap.get(ev.client_id) ?? 'Client',
    }));

    const kpi = kpisRes.data?.[0];
    const pendingBookingsCount = canBookings
      ? Number(kpi?.pending_bookings_count ?? 0)
      : null;

    const financials: AdminDashboardFinancials | null = canPayments
      ? {
          expectedRevenue: Number(kpi?.expected_revenue ?? 0),
          collectedRevenue: Number(kpi?.collected_revenue ?? 0),
          remainingBalance: Number(kpi?.remaining_balance ?? 0),
          overpaidAmount: Number(kpi?.overpaid_amount ?? 0),
          paymentProgressPct: Number(kpi?.payment_progress_pct ?? 0),
        }
      : null;

    const unassignedEventsCount = canEventsAll
      ? Number(kpi?.unassigned_events_count ?? 0)
      : 0;
    const draftAlbumsCount = canAlbums
      ? Number(kpi?.draft_albums_count ?? 0)
      : 0;
    const failedMediaCount = canMedia
      ? Number(kpi?.failed_media_count ?? 0)
      : 0;
    const pendingClientInvites = canClients
      ? Number(kpi?.pending_client_invitations_count ?? 0)
      : 0;
    const pendingTeamInvites = canTeam
      ? Number(kpi?.pending_team_invitations_count ?? 0)
      : 0;
    const pendingInvitationsTotal = pendingClientInvites + pendingTeamInvites;

    const alerts: AdminDashboardAlert[] = [];
    if (failedMediaCount > 0) {
      alerts.push({
        id: 'failed-media',
        severity: 'danger',
        count: failedMediaCount,
        to: ROUTES.ADMIN_MEDIA,
      });
    }
    if (financials && financials.remainingBalance > 0) {
      alerts.push({
        id: 'remaining-balance',
        severity: 'warning',
        count: 1,
        amount: financials.remainingBalance,
        to: ROUTES.ADMIN_PAYMENTS,
      });
    }
    if (financials && financials.overpaidAmount > 0) {
      alerts.push({
        id: 'overpaid-warning',
        severity: 'warning',
        count: 1,
        amount: financials.overpaidAmount,
        to: ROUTES.ADMIN_PAYMENTS,
      });
    }
    if (pendingBookingsCount !== null && pendingBookingsCount > 0) {
      alerts.push({
        id: 'pending-bookings',
        severity: 'champagne',
        count: pendingBookingsCount,
        to: ROUTES.ADMIN_BOOKINGS,
      });
    }
    if (unassignedEventsCount > 0) {
      alerts.push({
        id: 'unassigned-events',
        severity: 'warning',
        count: unassignedEventsCount,
        to: ROUTES.ADMIN_EVENTS,
      });
    }
    if (draftAlbumsCount > 0) {
      alerts.push({
        id: 'draft-albums',
        severity: 'champagne',
        count: draftAlbumsCount,
        to: ROUTES.ADMIN_ALBUMS,
      });
    }
    if (pendingInvitationsTotal > 0) {
      alerts.push({
        id: 'pending-invitations',
        severity: 'champagne',
        count: pendingInvitationsTotal,
        to: pendingClientInvites > 0 ? ROUTES.ADMIN_CLIENTS : ROUTES.ADMIN_TEAM,
      });
    }

    // Construire un flux d'activité récente 100 % réel à partir des tables autorisées
    const activityItems: DashboardActivityItem[] = [];

    for (const c of recentClientsRes.data ?? []) {
      activityItems.push({
        id: `client-${c.id}`,
        kind: 'client',
        title: c.couple_title,
        detail: c.city ?? '',
        timestamp: c.created_at,
        to: routeBuilders.adminClientDetail(c.id),
      });
    }

    for (const b of bookingsRes.data ?? []) {
      const couple = b.partner_name
        ? `${b.full_name} & ${b.partner_name}`
        : b.full_name;
      activityItems.push({
        id: `booking-${b.id}`,
        kind: 'booking',
        title: couple,
        detail: `${b.event_type} · ${b.venue}`,
        timestamp: b.updated_at || b.created_at,
        to: ROUTES.ADMIN_BOOKINGS,
        status: b.status,
      });
    }

    for (const m of recentMediaRes.data ?? []) {
      activityItems.push({
        id: `media-${m.id}`,
        kind: 'media',
        title: m.original_filename,
        detail: m.media_type,
        timestamp: m.created_at,
        to: `${ROUTES.ADMIN_MEDIA}?albumId=${encodeURIComponent(m.album_id)}`,
        status: m.processing_status,
      });
    }

    for (const a of recentAlbumsRes.data ?? []) {
      activityItems.push({
        id: `album-${a.id}`,
        kind: 'album',
        title: a.title,
        detail: a.status,
        timestamp: a.published_at || a.updated_at,
        to: ROUTES.ADMIN_ALBUMS,
        status: a.status,
      });
    }

    for (const p of recentPaymentsRes.data ?? []) {
      activityItems.push({
        id: `payment-${p.id}`,
        kind: 'payment',
        title: clientMap.get(p.client_id) ?? 'Client',
        detail: p.method,
        timestamp: p.created_at,
        to: ROUTES.ADMIN_PAYMENTS,
        amount: Number(p.amount),
        status: p.status,
      });
    }

    activityItems.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    return {
      stats: {
        clientsCount: canClients ? (clientsCountRes.count ?? 0) : null,
        bookingsCount: canBookings ? Number(kpi?.bookings_count ?? 0) : null,
        pendingBookingsCount,
        upcomingEventsCount: Number(kpi?.upcoming_events_count ?? 0),
        completedEventsCount: Number(kpi?.completed_events_count ?? 0),
        publishedAlbumsCount: Number(kpi?.published_albums_count ?? 0),
        financials,
      },
      recentBookings: (bookingsRes.data ?? []).slice(0, 5),
      upcomingEvents: upcomingEventsRes.data ?? [],
      calendarEvents,
      recentActivity: activityItems.slice(0, 10),
      alerts,
    };
  } catch (err) {
    throw normalizeServiceError(
      err,
      'Impossible de charger les indicateurs du tableau de bord.',
    );
  }
}

export async function searchAdminGlobal(
  rawQuery: string,
  role: StudioRole | null,
  customPermissions?: readonly string[] | null,
): Promise<GlobalSearchResults> {
  const clean = sanitizeSearchPattern(rawQuery);
  if (clean.length < 2) {
    return {
      clients: [],
      events: [],
      albums: [],
      bookings: [],
      shopProducts: [],
      shopOrders: [],
    };
  }

  const supabase = requireSupabaseClient();
  const canClients = hasStudioPermission(role, 'clients:read', customPermissions);
  const canBookings = hasStudioPermission(role, 'bookings:read', customPermissions);
  const canPackages = hasStudioPermission(role, 'packages:manage', customPermissions);
  const canEvents =
    hasStudioPermission(role, 'events:read_all', customPermissions) ||
    hasStudioPermission(role, 'events:read_assigned', customPermissions);
  const canAlbums =
    canEvents || hasStudioPermission(role, 'media:organize', customPermissions);

  const [
    clientsRes,
    eventsRes,
    albumsRes,
    bookingsRes,
    shopProductsRes,
    shopOrdersRes,
  ] = await Promise.all([
    canClients
      ? supabase
          .from('clients')
          .select('id, couple_title, email')
          .eq('is_archived', false)
          .or(
            `couple_title.ilike.%${clean}%,email.ilike.%${clean}%,primary_contact_name.ilike.%${clean}%`,
          )
          .limit(5)
      : Promise.resolve({ data: [], error: null }),
    canEvents
      ? supabase
          .from('events')
          .select('id, title, event_date, status')
          .eq('is_archived', false)
          .or(
            `title.ilike.%${clean}%,venue.ilike.%${clean}%,event_type.ilike.%${clean}%`,
          )
          .order('event_date', { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [], error: null }),
    canAlbums
      ? supabase
          .from('albums')
          .select('id, title, status, event_id')
          .ilike('title', `%${clean}%`)
          .limit(5)
      : Promise.resolve({ data: [], error: null }),
    canBookings
      ? supabase
          .from('bookings')
          .select('id, full_name, partner_name, event_date, status')
          .or(
            `full_name.ilike.%${clean}%,partner_name.ilike.%${clean}%,email.ilike.%${clean}%,venue.ilike.%${clean}%`,
          )
          .order('created_at', { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [], error: null }),
    canPackages
      ? supabase
          .from('shop_products')
          .select('id, name, price, stock_quantity')
          .or(
            `name.ilike.%${clean}%,brand.ilike.%${clean}%,sku.ilike.%${clean}%`,
          )
          .limit(5)
      : Promise.resolve({ data: [], error: null }),
    canBookings
      ? supabase
          .from('shop_orders')
          .select('id, order_code, customer_name, total_amount, status')
          .or(
            `order_code.ilike.%${clean}%,customer_name.ilike.%${clean}%,customer_phone.ilike.%${clean}%`,
          )
          .order('created_at', { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (clientsRes.error) {
    throw normalizeServiceError(clientsRes.error, 'Erreur recherche clients.');
  }
  if (eventsRes.error) {
    throw normalizeServiceError(eventsRes.error, 'Erreur recherche événements.');
  }
  if (albumsRes.error) {
    throw normalizeServiceError(albumsRes.error, 'Erreur recherche albums.');
  }
  if (bookingsRes.error) {
    throw normalizeServiceError(bookingsRes.error, 'Erreur recherche réservations.');
  }
  if (shopProductsRes.error) {
    throw normalizeServiceError(
      shopProductsRes.error,
      'Erreur recherche produits magasin.',
    );
  }
  if (shopOrdersRes.error) {
    throw normalizeServiceError(
      shopOrdersRes.error,
      'Erreur recherche commandes magasin.',
    );
  }

  return {
    clients: (clientsRes.data ?? []).map((c) => ({
      id: c.id,
      coupleTitle: c.couple_title,
      email: c.email,
    })),
    events: (eventsRes.data ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      eventDate: e.event_date,
      status: e.status,
    })),
    albums: (albumsRes.data ?? []).map((a) => ({
      id: a.id,
      title: a.title,
      status: a.status,
      eventId: a.event_id,
    })),
    bookings: (bookingsRes.data ?? []).map((b) => ({
      id: b.id,
      label: b.partner_name ? `${b.full_name} & ${b.partner_name}` : b.full_name,
      eventDate: b.event_date,
      status: b.status,
    })),
    shopProducts: (shopProductsRes.data ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      price: Number(p.price),
      stockQuantity: p.stock_quantity,
    })),
    shopOrders: (shopOrdersRes.data ?? []).map((o) => ({
      id: o.id,
      orderCode: o.order_code,
      customerName: o.customer_name,
      totalAmount: Number(o.total_amount),
      status: o.status,
    })),
  };
}
