export const ROUTES = {
  // Espace Public
  HOME: '/',
  PORTFOLIO: '/portfolio',
  PORTFOLIO_CATEGORY: '/portfolio/:category',
  ABOUT: '/about',
  SERVICES: '/services',
  PACKAGES: '/packages',
  SHOP: '/shop',
  CONTACT: '/contact',
  BOOKING: '/booking',
  LOGIN: '/login',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',
  INVITE: '/invite/:token',
  UNAUTHORIZED: '/unauthorized',

  // Espace Client
  CLIENT_DASHBOARD: '/client/dashboard',
  CLIENT_EVENTS: '/client/events',
  CLIENT_EVENT_DETAIL: '/client/events/:eventId',
  CLIENT_ALBUMS: '/client/albums',
  CLIENT_ALBUM_DETAIL: '/client/albums/:albumId',
  CLIENT_VIDEOS: '/client/videos',
  CLIENT_FAVORITES: '/client/favorites',
  CLIENT_NOTIFICATIONS: '/client/notifications',
  CLIENT_PROFILE: '/client/profile',
  CLIENT_SETTINGS: '/client/settings',

  // Espace Admin & Équipe
  ADMIN_ROOT: '/admin',
  ADMIN_DASHBOARD: '/admin/dashboard',
  ADMIN_BOOKINGS: '/admin/bookings',
  ADMIN_CLIENTS: '/admin/clients',
  ADMIN_CLIENT_DETAIL: '/admin/clients/:clientId',
  ADMIN_EVENTS: '/admin/events',
  ADMIN_EVENT_DETAIL: '/admin/events/:eventId',
  ADMIN_CONTRACTS: '/admin/contracts',
  ADMIN_ALBUMS: '/admin/albums',
  ADMIN_MEDIA: '/admin/media',
  ADMIN_PORTFOLIO: '/admin/portfolio',
  ADMIN_PACKAGES: '/admin/packages',
  ADMIN_SHOP: '/admin/shop',
  ADMIN_TEAM: '/admin/team',
  ADMIN_PAYMENTS: '/admin/payments',
  ADMIN_NOTIFICATIONS: '/admin/notifications',
  ADMIN_SETTINGS: '/admin/settings',
  ADMIN_AUDIT_LOGS: '/admin/audit-logs',
} as const;

export const routeBuilders = {
  portfolioCategory: (category: string) => `/portfolio/${encodeURIComponent(category)}`,
  clientEventDetail: (eventId: string) => `/client/events/${encodeURIComponent(eventId)}`,
  clientAlbumDetail: (albumId: string) => `/client/albums/${encodeURIComponent(albumId)}`,
  adminClientDetail: (clientId: string) => `/admin/clients/${encodeURIComponent(clientId)}`,
  adminEventDetail: (eventId: string) => `/admin/events/${encodeURIComponent(eventId)}`,
  invite: (token: string) => `/invite/${encodeURIComponent(token)}`,
};

