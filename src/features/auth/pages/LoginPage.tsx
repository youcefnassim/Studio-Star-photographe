import { useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, Lock, ShieldOff } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { useToast } from '@/hooks/useToast';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { LoadingState } from '@/components/ui/DataState';
import { FieldError, Input, Label } from '@/components/ui/FormControls';
import {
  loginSchema,
  type LoginFormValues,
} from '@/features/auth/schemas/authSchemas';
import { signInStudioOrClient } from '@/features/auth/services/authService';
import { getLoginThrottleState } from '@/features/auth/utils/loginThrottle';
import { useAuth } from '@/hooks/useAuth';

function sanitizeRedirectPath(candidate: string | null | undefined): string | null {
  if (!candidate) return null;
  if (!candidate.startsWith('/') || candidate.startsWith('//')) return null;
  if (candidate === ROUTES.LOGIN || candidate === ROUTES.ADMIN_ROOT) return null;
  return candidate;
}

export function LoginPage() {
  const {
    isConfigured,
    isLoading,
    session,
    user,
    isAccountDeactivated,
    isPasswordRecovery,
    isStudioUser,
    isClientUser,
    signOut,
  } = useAuth();
  const { notify } = useToast();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [authError, setAuthError] = useState<string | null>(null);

  const throttle = getLoginThrottleState();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  if (isLoading) {
    return (
      <LoadingState
        variant="fullscreen"
        label="Vérification de votre session..."
      />
    );
  }

  if (session) {
    if (isPasswordRecovery) {
      return <Navigate to={ROUTES.RESET_PASSWORD} replace />;
    }

    const redirectParam = sanitizeRedirectPath(searchParams.get('redirect'));
    const stateFrom = sanitizeRedirectPath(
      (location.state as { from?: string } | null)?.from,
    );
    const requestedPath = redirectParam ?? stateFrom;

    if (requestedPath && requestedPath.startsWith('/invite/')) {
      return <Navigate to={requestedPath} replace />;
    }

    if (!isAccountDeactivated) {
      if (isStudioUser) {
        const safeAdminTarget =
          requestedPath && requestedPath.startsWith('/admin')
            ? requestedPath
            : ROUTES.ADMIN_DASHBOARD;
        return <Navigate to={safeAdminTarget} replace />;
      }
      if (isClientUser) {
        const safeClientTarget =
          requestedPath && requestedPath.startsWith('/client')
            ? requestedPath
            : ROUTES.CLIENT_DASHBOARD;
        return <Navigate to={safeClientTarget} replace />;
      }
    }

    // Utilisateur connecté mais désactivé ou sans dossier actif associé
    return (
      <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-ivory px-4 py-14">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-sm bg-danger/10 text-danger">
              <ShieldOff className="h-5 w-5" />
            </div>
            <CardTitle>
              {isAccountDeactivated
                ? 'Compte désactivé'
                : 'Aucun espace actif associé'}
            </CardTitle>
            <CardDescription>
              Connecté en tant que <strong>{user?.email}</strong>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-obsidian/80">
            <p>
              {isAccountDeactivated
                ? "Votre accès a été désactivé par l'administration du studio."
                : "Ce compte n'est encore lié à aucun dossier couple ni membre d'équipe actif. Si vous avez reçu un lien d'invitation, ouvrez-le directement."}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button variant="obsidian" onClick={() => void signOut()}>
                Se déconnecter
              </Button>
              <Link to={ROUTES.HOME}>
                <Button variant="outline">Retour à l’accueil</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError(null);
    try {
      await signInStudioOrClient(values.email, values.password);
      notify({
        tone: 'success',
        title: 'Connexion réussie',
        description: 'Chargement de votre espace privé...',
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Identifiants invalides.';
      setAuthError(message);
      notify({
        tone: 'error',
        title: 'Échec de connexion',
        description: message,
      });
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-ivory px-4 py-14">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link to={ROUTES.HOME} className="inline-block">
            <BrandLogo tone="dark" showTagline />
          </Link>
        </div>

        <Card>
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-sm bg-obsidian text-champagne">
              <Lock className="h-4 w-4" />
            </div>
            <CardTitle>Espace Privé Studio Photostar</CardTitle>
            <CardDescription>
              Accès réservé aux couples invités et à l’équipe du studio.
              L’inscription libre est désactivée.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {!isConfigured && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-sm border border-warning/35 bg-warning/10 p-3.5 text-xs text-obsidian"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <div>
                  <p className="font-semibold">Supabase non configuré</p>
                  <p className="mt-0.5 text-obsidian/75">
                    Copiez <code>.env.example</code> vers <code>.env.local</code>{' '}
                    et ajoutez vos clés publiques Supabase pour activer
                    l’authentification.
                  </p>
                </div>
              </div>
            )}

            {throttle.isLocked && (
              <div
                role="alert"
                className="mb-5 rounded-sm border border-danger/35 bg-danger/10 p-3.5 text-xs font-medium text-danger"
              >
                Trop de tentatives infructueuses. Réessayez dans environ{' '}
                {Math.max(1, Math.ceil(throttle.remainingSeconds / 60))} minute(s).
              </div>
            )}

            {authError && !throttle.isLocked && (
              <div
                role="alert"
                className="mb-5 rounded-sm border border-danger/30 bg-danger/10 p-3.5 text-xs font-medium text-danger"
              >
                {authError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div>
                <Label htmlFor="login-email">Adresse email</Label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="couple@exemple.com"
                  className="mt-1.5"
                  {...register('email')}
                />
                <FieldError message={errors.email?.message} />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password">Mot de passe</Label>
                  <Link
                    to={ROUTES.FORGOT_PASSWORD}
                    className="text-xs text-champagne-deep underline underline-offset-4 hover:text-obsidian"
                  >
                    Mot de passe oublié ?
                  </Link>
                </div>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="mt-1.5"
                  {...register('password')}
                />
                <FieldError message={errors.password?.message} />
              </div>

              <Button
                type="submit"
                variant="champagne"
                className="w-full"
                isLoading={isSubmitting}
                disabled={!isConfigured || throttle.isLocked}
              >
                Se connecter
              </Button>
            </form>

            <p className="mt-6 border-t border-border-light pt-4 text-center text-xs text-stone-gray">
              Vous souhaitez réserver une prestation ?{' '}
              <Link
                to={ROUTES.BOOKING}
                className="font-medium text-champagne-deep underline underline-offset-4"
              >
                Faire une demande
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
