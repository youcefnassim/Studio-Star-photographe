import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import {
  RequireAuth,
  RequireClientAccess,
  RequireStudioMember,
} from '@/app/router/RouteGuards';
import { ScrollToTop } from '@/app/router/ScrollToTop';
import { ROUTES } from '@/app/router/routes';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { LoadingState } from '@/components/ui/DataState';
import { HomePage } from '@/features/public/pages/HomePage';

// Layouts des espaces authentifiés (chargement différé)
const ClientLayout = lazy(() =>
  import('@/components/layout/ClientLayout').then((m) => ({
    default: m.ClientLayout,
  })),
);
const AdminLayout = lazy(() =>
  import('@/components/layout/AdminLayout').then((m) => ({
    default: m.AdminLayout,
  })),
);

// Pages publiques secondaires
const PortfolioPage = lazy(() =>
  import('@/features/public/pages/PortfolioPage').then((m) => ({
    default: m.PortfolioPage,
  })),
);
const AboutPage = lazy(() =>
  import('@/features/public/pages/AboutPage').then((m) => ({
    default: m.AboutPage,
  })),
);
const ServicesPage = lazy(() =>
  import('@/features/public/pages/ServicesPage').then((m) => ({
    default: m.ServicesPage,
  })),
);
const PackagesPage = lazy(() =>
  import('@/features/public/pages/PackagesPage').then((m) => ({
    default: m.PackagesPage,
  })),
);
const ShopPage = lazy(() =>
  import('@/features/shop/pages/ShopPage').then((m) => ({
    default: m.ShopPage,
  })),
);
const ContactPage = lazy(() =>
  import('@/features/public/pages/ContactPage').then((m) => ({
    default: m.ContactPage,
  })),
);
const BookingPage = lazy(() =>
  import('@/features/bookings/pages/BookingPage').then((m) => ({
    default: m.BookingPage,
  })),
);
const NotFoundPage = lazy(() =>
  import('@/features/public/pages/NotFoundPage').then((m) => ({
    default: m.NotFoundPage,
  })),
);

// Pages d'authentification & invitations
const LoginPage = lazy(() =>
  import('@/features/auth/pages/LoginPage').then((m) => ({
    default: m.LoginPage,
  })),
);
const ForgotPasswordPage = lazy(() =>
  import('@/features/auth/pages/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import('@/features/auth/pages/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
  })),
);
const AcceptInvitationPage = lazy(() =>
  import('@/features/auth/pages/AcceptInvitationPage').then((m) => ({
    default: m.AcceptInvitationPage,
  })),
);
const UnauthorizedPage = lazy(() =>
  import('@/features/auth/pages/UnauthorizedPage').then((m) => ({
    default: m.UnauthorizedPage,
  })),
);

// Pages Espace Client
const ClientDashboardPage = lazy(() =>
  import('@/features/client/pages/ClientDashboardPage').then((m) => ({
    default: m.ClientDashboardPage,
  })),
);
const ClientEventsPage = lazy(() =>
  import('@/features/client/pages/ClientEventsPage').then((m) => ({
    default: m.ClientEventsPage,
  })),
);
const ClientEventDetailPage = lazy(() =>
  import('@/features/client/pages/ClientEventDetailPage').then((m) => ({
    default: m.ClientEventDetailPage,
  })),
);
const ClientAlbumsPage = lazy(() =>
  import('@/features/client/pages/ClientAlbumsPage').then((m) => ({
    default: m.ClientAlbumsPage,
  })),
);
const ClientAlbumDetailPage = lazy(() =>
  import('@/features/client/pages/ClientAlbumDetailPage').then((m) => ({
    default: m.ClientAlbumDetailPage,
  })),
);
const ClientVideosPage = lazy(() =>
  import('@/features/client/pages/ClientVideosPage').then((m) => ({
    default: m.ClientVideosPage,
  })),
);
const ClientFavoritesPage = lazy(() =>
  import('@/features/client/pages/ClientFavoritesPage').then((m) => ({
    default: m.ClientFavoritesPage,
  })),
);
const ClientNotificationsPage = lazy(() =>
  import('@/features/client/pages/ClientNotificationsPage').then((m) => ({
    default: m.ClientNotificationsPage,
  })),
);
const ClientProfilePage = lazy(() =>
  import('@/features/client/pages/ClientProfilePage').then((m) => ({
    default: m.ClientProfilePage,
  })),
);
const ClientSettingsPage = lazy(() =>
  import('@/features/client/pages/ClientSettingsPage').then((m) => ({
    default: m.ClientSettingsPage,
  })),
);

// Pages Console Administration
const AdminDashboardPage = lazy(() =>
  import('@/features/admin/pages/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const AdminPortfolioPage = lazy(() =>
  import('@/features/admin/pages/AdminPortfolioPage').then((m) => ({
    default: m.AdminPortfolioPage,
  })),
);
const AdminBookingsPage = lazy(() =>
  import('@/features/bookings/pages/AdminBookingsPage').then((m) => ({
    default: m.AdminBookingsPage,
  })),
);
const AdminClientsPage = lazy(() =>
  import('@/features/clients/pages/AdminClientsPage').then((m) => ({
    default: m.AdminClientsPage,
  })),
);
const AdminClientDetailPage = lazy(() =>
  import('@/features/clients/pages/AdminClientDetailPage').then((m) => ({
    default: m.AdminClientDetailPage,
  })),
);
const AdminEventsPage = lazy(() =>
  import('@/features/events/pages/AdminEventsPage').then((m) => ({
    default: m.AdminEventsPage,
  })),
);
const AdminEventDetailPage = lazy(() =>
  import('@/features/events/pages/AdminEventDetailPage').then((m) => ({
    default: m.AdminEventDetailPage,
  })),
);
const AdminContractsPage = lazy(() =>
  import('@/features/events/pages/AdminContractsPage').then((m) => ({
    default: m.AdminContractsPage,
  })),
);
const AdminAlbumsPage = lazy(() =>
  import('@/features/albums/pages/AdminAlbumsPage').then((m) => ({
    default: m.AdminAlbumsPage,
  })),
);
const AdminMediaPage = lazy(() =>
  import('@/features/media/pages/AdminMediaPage').then((m) => ({
    default: m.AdminMediaPage,
  })),
);
const AdminPackagesPage = lazy(() =>
  import('@/features/packages/pages/AdminPackagesPage').then((m) => ({
    default: m.AdminPackagesPage,
  })),
);
const AdminShopPage = lazy(() =>
  import('@/features/shop/pages/AdminShopPage').then((m) => ({
    default: m.AdminShopPage,
  })),
);
const AdminTeamPage = lazy(() =>
  import('@/features/team/pages/AdminTeamPage').then((m) => ({
    default: m.AdminTeamPage,
  })),
);
const AdminPaymentsPage = lazy(() =>
  import('@/features/payments/pages/AdminPaymentsPage').then((m) => ({
    default: m.AdminPaymentsPage,
  })),
);
const AdminNotificationsPage = lazy(() =>
  import('@/features/admin/pages/AdminNotificationsPage').then((m) => ({
    default: m.AdminNotificationsPage,
  })),
);
const AdminSettingsPage = lazy(() =>
  import('@/features/admin/pages/AdminSettingsPage').then((m) => ({
    default: m.AdminSettingsPage,
  })),
);
const AdminAuditLogsPage = lazy(() =>
  import('@/features/admin/pages/AdminAuditLogsPage').then((m) => ({
    default: m.AdminAuditLogsPage,
  })),
);

export function AppRouter() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense
        fallback={
          <LoadingState
            variant="fullscreen"
            label="Chargement de Studio Photostar..."
          />
        }
      >
        <Routes>
          {/* 1. SITE PUBLIC */}
          <Route element={<PublicLayout />}>
            <Route path={ROUTES.HOME} element={<HomePage />} />
            <Route path={ROUTES.PORTFOLIO} element={<PortfolioPage />} />
            <Route path={ROUTES.PORTFOLIO_CATEGORY} element={<PortfolioPage />} />
            <Route path={ROUTES.ABOUT} element={<AboutPage />} />
            <Route path={ROUTES.SERVICES} element={<ServicesPage />} />
            <Route path={ROUTES.PACKAGES} element={<PackagesPage />} />
            <Route path={ROUTES.SHOP} element={<ShopPage />} />
            <Route path={ROUTES.CONTACT} element={<ContactPage />} />
            <Route path={ROUTES.BOOKING} element={<BookingPage />} />
            <Route path={ROUTES.LOGIN} element={<LoginPage />} />
            <Route path={ROUTES.ADMIN_ROOT} element={<LoginPage />} />
            <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
            <Route path={ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />
            <Route path={ROUTES.INVITE} element={<AcceptInvitationPage />} />
            <Route path={ROUTES.UNAUTHORIZED} element={<UnauthorizedPage />} />
          </Route>

          {/* 2. ESPACE PRIVÉ DES CLIENTS (COUPLE) */}
          <Route element={<RequireAuth />}>
            <Route element={<RequireClientAccess />}>
              <Route element={<ClientLayout />}>
                <Route
                  path={ROUTES.CLIENT_DASHBOARD}
                  element={<ClientDashboardPage />}
                />
                <Route
                  path={ROUTES.CLIENT_EVENTS}
                  element={<ClientEventsPage />}
                />
                <Route
                  path={ROUTES.CLIENT_EVENT_DETAIL}
                  element={<ClientEventDetailPage />}
                />
                <Route
                  path={ROUTES.CLIENT_ALBUMS}
                  element={<ClientAlbumsPage />}
                />
                <Route
                  path={ROUTES.CLIENT_ALBUM_DETAIL}
                  element={<ClientAlbumDetailPage />}
                />
                <Route
                  path={ROUTES.CLIENT_VIDEOS}
                  element={<ClientVideosPage />}
                />
                <Route
                  path={ROUTES.CLIENT_FAVORITES}
                  element={<ClientFavoritesPage />}
                />
                <Route
                  path={ROUTES.CLIENT_NOTIFICATIONS}
                  element={<ClientNotificationsPage />}
                />
                <Route
                  path={ROUTES.CLIENT_PROFILE}
                  element={<ClientProfilePage />}
                />
                <Route
                  path={ROUTES.CLIENT_SETTINGS}
                  element={<ClientSettingsPage />}
                />
              </Route>
            </Route>
          </Route>

          {/* 3. DASHBOARD ADMINISTRATION & ÉQUIPE */}
          <Route element={<RequireAuth />}>
            <Route element={<RequireStudioMember />}>
              <Route element={<AdminLayout />}>
                <Route
                  path={ROUTES.ADMIN_DASHBOARD}
                  element={<AdminDashboardPage />}
                />
                <Route
                  element={<RequireStudioMember permission="bookings:read" />}
                >
                  <Route
                    path={ROUTES.ADMIN_BOOKINGS}
                    element={<AdminBookingsPage />}
                  />
                </Route>
                <Route
                  element={<RequireStudioMember permission="clients:read" />}
                >
                  <Route
                    path={ROUTES.ADMIN_CLIENTS}
                    element={<AdminClientsPage />}
                  />
                  <Route
                    path={ROUTES.ADMIN_CLIENT_DETAIL}
                    element={<AdminClientDetailPage />}
                  />
                </Route>
                <Route
                  element={
                    <RequireStudioMember permission="events:read_assigned" />
                  }
                >
                  <Route
                    path={ROUTES.ADMIN_EVENTS}
                    element={<AdminEventsPage />}
                  />
                  <Route
                    path={ROUTES.ADMIN_EVENT_DETAIL}
                    element={<AdminEventDetailPage />}
                  />
                </Route>
                <Route
                  element={<RequireStudioMember permission="events:write" />}
                >
                  <Route
                    path={ROUTES.ADMIN_CONTRACTS}
                    element={<AdminContractsPage />}
                  />
                </Route>
                <Route
                  element={<RequireStudioMember permission="media:organize" />}
                >
                  <Route
                    path={ROUTES.ADMIN_ALBUMS}
                    element={<AdminAlbumsPage />}
                  />
                </Route>
                <Route
                  element={<RequireStudioMember permission="packages:manage" />}
                >
                  <Route
                    path={ROUTES.ADMIN_PORTFOLIO}
                    element={<AdminPortfolioPage />}
                  />
                </Route>
                <Route
                  element={<RequireStudioMember permission="media:upload" />}
                >
                  <Route
                    path={ROUTES.ADMIN_MEDIA}
                    element={<AdminMediaPage />}
                  />
                </Route>
                <Route
                  element={<RequireStudioMember permission="packages:manage" />}
                >
                  <Route
                    path={ROUTES.ADMIN_PACKAGES}
                    element={<AdminPackagesPage />}
                  />
                </Route>
                <Route
                  path={ROUTES.ADMIN_SHOP}
                  element={<AdminShopPage />}
                />
                <Route
                  element={<RequireStudioMember permission="team:manage" />}
                >
                  <Route
                    path={ROUTES.ADMIN_TEAM}
                    element={<AdminTeamPage />}
                  />
                </Route>
                <Route
                  element={<RequireStudioMember permission="payments:read" />}
                >
                  <Route
                    path={ROUTES.ADMIN_PAYMENTS}
                    element={<AdminPaymentsPage />}
                  />
                </Route>
                <Route
                  path={ROUTES.ADMIN_NOTIFICATIONS}
                  element={<AdminNotificationsPage />}
                />
                <Route
                  element={
                    <RequireStudioMember permission="studio:settings:manage" />
                  }
                >
                  <Route
                    path={ROUTES.ADMIN_SETTINGS}
                    element={<AdminSettingsPage />}
                  />
                </Route>
                <Route
                  element={<RequireStudioMember permission="audit_logs:read" />}
                >
                  <Route
                    path={ROUTES.ADMIN_AUDIT_LOGS}
                    element={<AdminAuditLogsPage />}
                  />
                </Route>
              </Route>
            </Route>
          </Route>

          {/* 404 */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
