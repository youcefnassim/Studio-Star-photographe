import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Button } from '@/components/ui/Button';
import { ErrorState, LoadingState } from '@/components/ui/DataState';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import {
  hasStudioPermission,
  type StudioPermission,
} from '@/lib/permissions/roles';

export function RequireAuth() {
  const {
    isLoading,
    session,
    error,
    isAccountDeactivated,
    refreshAccountContext,
    signOut,
  } = useAuth();
  const { t } = useI18n();
  const location = useLocation();

  if (isLoading) {
    return (
      <LoadingState
        variant="fullscreen"
        label={t.auth.verifyingSession}
      />
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-xl px-6 py-20">
        <ErrorState
          title={t.common.errorTitle}
          description={error}
          onRetry={() => void refreshAccountContext()}
        />
      </div>
    );
  }

  if (!session) {
    return (
      <Navigate
        to={ROUTES.LOGIN}
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    );
  }

  if (isAccountDeactivated) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-20 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-danger/12 text-danger">
          <ShieldOff className="h-6 w-6" />
        </div>
        <h1 className="font-display text-3xl font-medium text-obsidian">
          {t.auth.deactivatedGuardTitle}
        </h1>
        <p className="mt-2 max-w-md text-sm text-stone-gray">
          {t.auth.deactivatedGuardDesc}
        </p>
        <Button
          variant="outline"
          className="mt-6"
          onClick={() => void signOut()}
        >
          {t.common.signOut}
        </Button>
      </div>
    );
  }

  return <Outlet />;
}

interface RequireStudioMemberProps {
  permission?: StudioPermission;
}

export function RequireStudioMember({ permission }: RequireStudioMemberProps) {
  const {
    isLoading,
    session,
    isStudioUser,
    studioRole,
    studioPermissions,
    isAccountDeactivated,
  } = useAuth();
  const { t } = useI18n();
  const location = useLocation();

  if (isLoading) {
    return (
      <LoadingState
        variant="fullscreen"
        label={t.auth.verifyingSession}
      />
    );
  }

  if (!session) {
    return (
      <Navigate
        to={ROUTES.LOGIN}
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    );
  }

  if (isAccountDeactivated || !isStudioUser) {
    return <Navigate to={ROUTES.UNAUTHORIZED} replace />;
  }

  if (
    permission &&
    !hasStudioPermission(studioRole, permission, studioPermissions)
  ) {
    return <Navigate to={ROUTES.UNAUTHORIZED} replace />;
  }

  return <Outlet />;
}

export function RequireClientAccess() {
  const {
    isLoading,
    session,
    isClientUser,
    isStudioUser,
    isAccountDeactivated,
  } = useAuth();
  const { t } = useI18n();
  const location = useLocation();

  if (isLoading) {
    return (
      <LoadingState
        variant="fullscreen"
        label={t.auth.verifyingSession}
      />
    );
  }

  if (!session) {
    return (
      <Navigate
        to={ROUTES.LOGIN}
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    );
  }

  if (isAccountDeactivated) {
    return <Navigate to={ROUTES.UNAUTHORIZED} replace />;
  }

  if (!isClientUser && isStudioUser) {
    return <Navigate to={ROUTES.ADMIN_DASHBOARD} replace />;
  }

  if (!isClientUser) {
    return <Navigate to={ROUTES.UNAUTHORIZED} replace />;
  }

  return <Outlet />;
}
