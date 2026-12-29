import { requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError, ServiceError } from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type { ClientUserRelationship } from '@/types/domain.types';
import { getLocalIsoDate } from '@/utils/format';

export type ClientEventRow = Database['public']['Tables']['events']['Row'];
export type ClientAlbumRow = Database['public']['Tables']['albums']['Row'];
export type ClientMediaRow = Database['public']['Tables']['media']['Row'];
export type ClientNotificationRow =
  Database['public']['Tables']['notifications']['Row'];
export type ClientFavoriteRow = Database['public']['Tables']['favorites']['Row'];

export type ClientSafePaymentRow =
  Database['public']['Functions']['get_my_client_payments']['Returns'][number];

export interface ClientPublishedAlbumSummary extends ClientAlbumRow {
  eventTitle: string;
  eventDate: string;
  photoCount: number;
  videoCount: number;
}

export interface ClientDashboardData {
  nextEvent: ClientEventRow | null;
  pastEvents: ClientEventRow[];
  publishedAlbums: ClientPublishedAlbumSummary[];
  totalPhotos: number;
  totalVideos: number;
  recentNotifications: ClientNotificationRow[];
  paymentTotals: {
    totalAgreed: number;
    totalPaid: number;
    remainingBalance: number;
  };
}

export async function fetchClientPublishedAlbums(): Promise<
  ClientPublishedAlbumSummary[]
> {
  const supabase = requireSupabaseClient();

  const [albumsRes, eventsRes] = await Promise.all([
    supabase
      .from('albums')
      .select('*')
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .order('sort_order', { ascending: true }),
    supabase.from('events').select('id, title, event_date').eq('is_archived', false),
  ]);

  if (albumsRes.error) {
    throw normalizeServiceError(
      albumsRes.error,
      'Impossible de charger vos albums privés.',
    );
  }
  if (eventsRes.error) {
    throw normalizeServiceError(
      eventsRes.error,
      'Impossible de charger vos événements.',
    );
  }

  const albums = albumsRes.data ?? [];
  const albumIds = albums.map((a) => a.id);

  const mediaRes =
    albumIds.length > 0
      ? await supabase
          .from('media')
          .select('album_id, media_type')
          .in('album_id', albumIds)
          .eq('is_archived', false)
          .eq('processing_status', 'ready')
      : { data: [], error: null };

  if (mediaRes.error) {
    throw normalizeServiceError(
      mediaRes.error,
      'Impossible de compter les médias des albums.',
    );
  }

  const eventMap = new Map((eventsRes.data ?? []).map((e) => [e.id, e]));
  const countsMap = new Map<string, { photos: number; videos: number }>();

  for (const m of mediaRes.data ?? []) {
    const entry = countsMap.get(m.album_id) ?? { photos: 0, videos: 0 };
    if (m.media_type === 'photo') entry.photos += 1;
    else entry.videos += 1;
    countsMap.set(m.album_id, entry);
  }

  return albums.map((album) => {
    const ev = eventMap.get(album.event_id);
    const counts = countsMap.get(album.id) ?? { photos: 0, videos: 0 };
    return {
      ...album,
      eventTitle: ev?.title ?? 'Votre événement',
      eventDate: ev?.event_date ?? '',
      photoCount: counts.photos,
      videoCount: counts.videos,
    };
  });
}

export async function fetchClientDashboardData(): Promise<ClientDashboardData> {
  const supabase = requireSupabaseClient();
  const todayIso = getLocalIsoDate();

  const [eventsRes, publishedAlbums, notificationsRes, paymentsRes] =
    await Promise.all([
      supabase
        .from('events')
        .select('*')
        .eq('is_archived', false)
        .order('event_date', { ascending: true }),
      fetchClientPublishedAlbums(),
      supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5),
      supabase.rpc('get_my_client_payments'),
    ]);

  if (eventsRes.error) {
    throw normalizeServiceError(eventsRes.error, 'Impossible de charger le tableau.');
  }
  if (notificationsRes.error) {
    throw normalizeServiceError(
      notificationsRes.error,
      'Impossible de charger les notifications.',
    );
  }
  if (paymentsRes.error) {
    throw normalizeServiceError(
      paymentsRes.error,
      'Impossible de charger le statut financier.',
    );
  }

  const events = eventsRes.data ?? [];
  const activeUpcoming = events.filter(
    (e) =>
      e.event_date >= todayIso &&
      e.status !== 'cancelled' &&
      e.status !== 'completed',
  );
  const nextEvent = activeUpcoming[0] ?? null;
  const pastEvents = events.filter(
    (e) => e.id !== nextEvent?.id && e.status !== 'cancelled',
  );

  const totalPhotos = publishedAlbums.reduce((s, a) => s + a.photoCount, 0);
  const totalVideos = publishedAlbums.reduce((s, a) => s + a.videoCount, 0);

  const activeEventIds = new Set(
    events.filter((e) => e.status !== 'cancelled').map((e) => e.id),
  );
  const totalAgreed = events
    .filter((e) => e.status !== 'cancelled')
    .reduce((sum, e) => sum + Number(e.agreed_price), 0);

  const totalPaid = (paymentsRes.data ?? [])
    .filter((p) => p.status === 'paid' && activeEventIds.has(p.event_id))
    .reduce((sum, p) => sum + Number(p.amount), 0);

  return {
    nextEvent,
    pastEvents,
    publishedAlbums,
    totalPhotos,
    totalVideos,
    recentNotifications: notificationsRes.data ?? [],
    paymentTotals: {
      totalAgreed,
      totalPaid,
      remainingBalance: Math.max(0, totalAgreed - totalPaid),
    },
  };
}

export async function fetchClientEventsList(): Promise<ClientEventRow[]> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('is_archived', false)
    .order('event_date', { ascending: false });

  if (error) {
    throw normalizeServiceError(error, 'Impossible de charger vos événements.');
  }
  return data ?? [];
}

export async function fetchClientEventDetail(eventId: string) {
  const supabase = requireSupabaseClient();

  const [eventRes, albumsRes, summaryRes, paymentsRes] = await Promise.all([
    supabase.from('events').select('*').eq('id', eventId).single(),
    supabase
      .from('albums')
      .select('*')
      .eq('event_id', eventId)
      .eq('status', 'published')
      .order('sort_order', { ascending: true }),
    supabase.rpc('get_event_payment_summary', { p_event_id: eventId }),
    supabase.rpc('get_my_client_payments'),
  ]);

  if (eventRes.error) {
    throw normalizeServiceError(eventRes.error, 'Événement introuvable.');
  }
  if (albumsRes.error) {
    throw normalizeServiceError(
      albumsRes.error,
      'Impossible de charger les albums.',
    );
  }
  if (summaryRes.error) {
    throw normalizeServiceError(
      summaryRes.error,
      'Impossible de calculer le résumé financier.',
    );
  }
  if (paymentsRes.error) {
    throw normalizeServiceError(
      paymentsRes.error,
      'Impossible de charger vos paiements.',
    );
  }

  const eventPayments = (paymentsRes.data ?? []).filter(
    (p) => p.event_id === eventId,
  );
  const summary = summaryRes.data?.[0];

  return {
    event: eventRes.data,
    albums: albumsRes.data ?? [],
    payments: eventPayments,
    financialSummary: summary
      ? {
          agreed_price: Number(summary.agreed_price),
          total_paid: Number(summary.total_paid),
          remaining_balance: Number(summary.remaining_balance),
        }
      : {
          agreed_price: Number(eventRes.data.agreed_price),
          total_paid: 0,
          remaining_balance: Number(eventRes.data.agreed_price),
        },
  };
}

export interface ClientAlbumDetailData {
  album: ClientAlbumRow;
  event: ClientEventRow | null;
  media: ClientMediaRow[];
  favorites: ClientFavoriteRow[];
}

export async function fetchClientAlbumDetail(
  albumId: string,
): Promise<ClientAlbumDetailData> {
  const supabase = requireSupabaseClient();

  const [albumRes, mediaRes, favoritesRes] = await Promise.all([
    supabase
      .from('albums')
      .select('*')
      .eq('id', albumId)
      .eq('status', 'published')
      .single(),
    supabase
      .from('media')
      .select('*')
      .eq('album_id', albumId)
      .eq('is_archived', false)
      .eq('processing_status', 'ready')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase.from('favorites').select('*').eq('album_id', albumId),
  ]);

  if (albumRes.error) {
    throw normalizeServiceError(
      albumRes.error,
      'Album privé introuvable ou non publié.',
    );
  }
  if (mediaRes.error) {
    throw normalizeServiceError(mediaRes.error, 'Impossible de charger la galerie.');
  }
  if (favoritesRes.error) {
    throw normalizeServiceError(
      favoritesRes.error,
      'Impossible de charger vos favoris.',
    );
  }

  const eventRes = await supabase
    .from('events')
    .select('*')
    .eq('id', albumRes.data.event_id)
    .maybeSingle();

  if (eventRes.error) {
    throw normalizeServiceError(
      eventRes.error,
      "Impossible de charger l'événement associé.",
    );
  }

  return {
    album: albumRes.data,
    event: eventRes.data ?? null,
    media: mediaRes.data ?? [],
    favorites: favoritesRes.data ?? [],
  };
}

export interface ClientVideoItem extends ClientMediaRow {
  albumTitle: string;
  eventTitle: string;
  allowDownload: boolean;
}

export async function fetchClientVideosList(): Promise<ClientVideoItem[]> {
  const supabase = requireSupabaseClient();
  const albums = await fetchClientPublishedAlbums();
  if (albums.length === 0) return [];

  const albumMap = new Map(albums.map((a) => [a.id, a]));
  const { data: videos, error } = await supabase
    .from('media')
    .select('*')
    .in(
      'album_id',
      albums.map((a) => a.id),
    )
    .eq('media_type', 'video')
    .eq('is_archived', false)
    .eq('processing_status', 'ready')
    .order('created_at', { ascending: false });

  if (error) {
    throw normalizeServiceError(error, 'Impossible de charger vos vidéos.');
  }

  return (videos ?? []).map((v) => {
    const alb = albumMap.get(v.album_id);
    return {
      ...v,
      albumTitle: alb?.title ?? 'Album',
      eventTitle: alb?.eventTitle ?? 'Événement',
      allowDownload: Boolean(alb?.allow_download),
    };
  });
}

export interface ClientFavoriteMediaItem {
  favoriteId: string;
  profileId: string;
  ownerName: string;
  isMine: boolean;
  albumId: string;
  albumTitle: string;
  allowDownload: boolean;
  media: ClientMediaRow;
}

export async function fetchClientFavoritesList(
  currentUserId: string,
): Promise<ClientFavoriteMediaItem[]> {
  const supabase = requireSupabaseClient();

  const { data: favs, error } = await supabase
    .from('favorites')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw normalizeServiceError(error, 'Impossible de charger vos favoris.');
  }

  const rows = favs ?? [];
  if (rows.length === 0) return [];

  const mediaIds = Array.from(new Set(rows.map((r) => r.media_id)));
  const albumIds = Array.from(new Set(rows.map((r) => r.album_id)));
  const profileIds = Array.from(new Set(rows.map((r) => r.profile_id)));

  const [mediaRes, albumsRes, profilesRes] = await Promise.all([
    supabase
      .from('media')
      .select('*')
      .in('id', mediaIds)
      .eq('is_archived', false)
      .eq('processing_status', 'ready'),
    supabase
      .from('albums')
      .select('id, title, allow_download, status')
      .in('id', albumIds)
      .eq('status', 'published'),
    supabase.from('profiles').select('id, full_name, email').in('id', profileIds),
  ]);

  if (mediaRes.error) {
    throw normalizeServiceError(
      mediaRes.error,
      'Impossible de charger les médias favoris.',
    );
  }
  if (albumsRes.error) {
    throw normalizeServiceError(
      albumsRes.error,
      'Impossible de charger les albums favoris.',
    );
  }
  if (profilesRes.error) {
    throw normalizeServiceError(
      profilesRes.error,
      'Impossible de charger les profils du dossier.',
    );
  }

  const mediaMap = new Map((mediaRes.data ?? []).map((m) => [m.id, m]));
  const albumMap = new Map((albumsRes.data ?? []).map((a) => [a.id, a]));
  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));

  const result: ClientFavoriteMediaItem[] = [];
  for (const fav of rows) {
    const media = mediaMap.get(fav.media_id);
    const album = albumMap.get(fav.album_id);
    if (!media || !album) continue;
    const owner = profileMap.get(fav.profile_id);
    result.push({
      favoriteId: fav.id,
      profileId: fav.profile_id,
      ownerName: owner?.full_name || owner?.email || 'Partenaire',
      isMine: fav.profile_id === currentUserId,
      albumId: album.id,
      albumTitle: album.title,
      allowDownload: album.allow_download,
      media,
    });
  }

  return result;
}

export async function toggleFavoriteMedia(params: {
  profileId: string;
  albumId: string;
  mediaId: string;
  currentlyFavorited: boolean;
}): Promise<void> {
  const supabase = requireSupabaseClient();

  if (params.currentlyFavorited) {
    const { error } = await supabase
      .from('favorites')
      .delete()
      .eq('profile_id', params.profileId)
      .eq('media_id', params.mediaId);

    if (error) {
      throw normalizeServiceError(error, 'Impossible de retirer ce favori.');
    }
    return;
  }

  const { error } = await supabase.from('favorites').insert({
    profile_id: params.profileId,
    album_id: params.albumId,
    media_id: params.mediaId,
  });

  if (error) {
    throw normalizeServiceError(error, "Impossible d'ajouter ce favori.");
  }
}

export interface CouplePartnerSummary {
  id: string;
  clientId: string;
  relationship: ClientUserRelationship;
  fullName: string;
  email: string;
}

export async function fetchCouplePartners(
  clientIds: string[],
): Promise<CouplePartnerSummary[]> {
  if (clientIds.length === 0) return [];
  const supabase = requireSupabaseClient();

  const { data: links, error } = await supabase
    .from('client_users')
    .select('id, client_id, profile_id, relationship')
    .in('client_id', clientIds)
    .eq('is_active', true);

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de charger les membres du dossier.',
    );
  }

  const profileIds = Array.from(new Set((links ?? []).map((l) => l.profile_id)));
  const profilesRes =
    profileIds.length > 0
      ? await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', profileIds)
      : { data: [], error: null };

  if (profilesRes.error) {
    throw normalizeServiceError(
      profilesRes.error,
      'Impossible de charger les membres du dossier.',
    );
  }

  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));

  return (links ?? []).map((l) => {
    const p = profileMap.get(l.profile_id);
    return {
      id: l.id,
      clientId: l.client_id,
      relationship: l.relationship,
      fullName: p?.full_name ?? 'Partenaire',
      email: p?.email ?? '',
    };
  });
}

export async function updateMyClientProfile(params: {
  profileId: string;
  fullName: string;
  phone: string | null;
}): Promise<void> {
  const supabase = requireSupabaseClient();
  if (params.fullName.trim().length < 2) {
    throw new ServiceError('Votre nom doit contenir au moins 2 caractères.');
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: params.fullName.trim(),
      phone: params.phone?.trim() || null,
    })
    .eq('id', params.profileId);

  if (error) {
    throw normalizeServiceError(error, 'Impossible de mettre à jour votre profil.');
  }
}

