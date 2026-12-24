import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { STUDIO_ROLE_LABELS } from '@/lib/permissions/roles';

export function UnauthorizedPage() {
  const { session, user, studioRole, isStudioUser, isClientUser, signOut } =
    useAuth();

  const homeTarget = isStudioUser
    ? ROUTES.ADMIN_DASHBOARD
    : isClientUser
      ? ROUTES.CLIENT_DASHBOARD
      : ROUTES.HOME;

  return (
    <div className="flex min-h-[75vh] flex-col items-center justify-center px-6 py-20 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h1 className="font-display text-4xl font-medium text-obsidian">
        Accès restreint
      </h1>
      <p className="mt-3 max-w-md text-sm text-stone-gray">
        Votre compte ne dispose pas des autorisations requises pour consulter
        cette section. Les accès clients et rôles studio sont vérifiés côté
        serveur.
      </p>

      {session && user?.email && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Badge tone="ivory">{user.email}</Badge>
          {studioRole && (
            <Badge tone="champagne">{STUDIO_ROLE_LABELS[studioRole]}</Badge>
          )}
        </div>
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to={homeTarget}>
          <Button variant="champagne">
            {isStudioUser || isClientUser
              ? 'Retour à mon espace'
              : 'Retour à l’accueil'}
          </Button>
        </Link>
        {session && (
          <Button variant="outline" onClick={() => void signOut()}>
            Changer de compte
          </Button>
        )}
      </div>
    </div>
  );
}
