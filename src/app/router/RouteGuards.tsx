import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Button } from '@/components/ui/Button';
import { ErrorState, LoadingState } from '@/components/ui/DataState';
import { useAuth } from '@/hooks/useAuth';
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
  const location = useLocation();

  if (isLoading) {
    return (
      <LoadingState
        variant="fullscreen"
        label="Vérification de votre session Studio Photostar..."
      />
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-xl px-6 py-20">
        <ErrorState
          title="Erreur d'authentification"
          description={error}
          onRetry={() => void refreshAccountContext()}
        />
      </div>
    );
  }

  if (!session) {
    return (
      <Navigate to={ROUTES.LOGIN} replace state={{ from: location.pathname }} />
    );
  }

  if (isAccountDeactivated) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-20 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-danger/12 text-danger">
          <ShieldOff className="h-6 w-6" />
        </div>
        <h1 className="font-display text-3xl font-medium text-obsidian">
          Accès désactivé
        </h1>
        <p className="mt-2 max-w-md text-sm text-stone-gray">
          Ce compte a été désactivé par l’administration de Studio Photostar.
          Contactez le studio si vous pensez qu’il s’agit d’une erreur.
        </p>
        <Button
          variant="outline"
          className="mt-6"
          onClick={() => void signOut()}
        >
          Se déconnecter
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
  const { isLoading, session, isStudioUser, studioRole, isAccountDeactivated } =
    useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <LoadingState
        variant="fullscreen"
        label="Chargement de l'espace administration..."
      />
    );
  }

  if (!session) {
    return (
      <Navigate to={ROUTES.LOGIN} replace state={{ from: location.pathname }} />
    );
  }

  if (isAccountDeactivated || !isStudioUser) {
    return <Navigate to={ROUTES.UNAUTHORIZED} replace />;
  }

  if (permission && !hasStudioPermission(studioRole, permission)) {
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
  const location = useLocation();

  if (isLoading) {
    return (
      <LoadingState
        variant="fullscreen"
        label="Ouverture de votre espace privé..."
      />
    );
  }

  if (!session) {
    return (
      <Navigate to={ROUTES.LOGIN} replace state={{ from: location.pathname }} />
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
