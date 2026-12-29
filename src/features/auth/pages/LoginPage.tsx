import { useEffect, useState } from 'react';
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
import { useI18n } from '@/hooks/useI18n';

function sanitizeRedirectPath(candidate: string | null | undefined): string | null {
  if (!candidate) return null;
  if (
    !candidate.startsWith('/') ||
    candidate.startsWith('//') ||
    candidate.startsWith('/\\')
  ) {
    return null;
  }
  if (candidate === ROUTES.LOGIN || candidate === ROUTES.ADMIN_ROOT) return null;
  return candidate;
}

export function LoginPage() {
  const {
    isConfigured,
    isLoading,
    error: contextError,
    session,
    user,
    isAccountDeactivated,
    isPasswordRecovery,
    isStudioUser,
    isClientUser,
    signOut,
  } = useAuth();
  const { notify } = useToast();
  const { t } = useI18n();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [authError, setAuthError] = useState<string | null>(null);
  const [, setThrottleTick] = useState(0);

  const throttle = getLoginThrottleState();

  useEffect(() => {
    if (!throttle.isLocked) return;
    const waitMs = Math.max(1000, Math.min(throttle.remainingSeconds * 1000, 60_000));
    const timer = window.setTimeout(() => {
      setThrottleTick((tick) => tick + 1);
    }, waitMs);
    return () => window.clearTimeout(timer);
  }, [throttle.isLocked, throttle.remainingSeconds]);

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
        label={t.auth.verifyingSession}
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
      const wantsClientRoute =
        requestedPath === '/client' ||
        Boolean(requestedPath?.startsWith('/client/'));
      const wantsAdminRoute =
        requestedPath === '/admin' ||
        Boolean(requestedPath?.startsWith('/admin/'));

      if (isClientUser && wantsClientRoute && requestedPath) {
        return <Navigate to={requestedPath} replace />;
      }
      if (isStudioUser && wantsAdminRoute && requestedPath) {
        return <Navigate to={requestedPath} replace />;
      }
      if (isStudioUser) {
        return <Navigate to={ROUTES.ADMIN_DASHBOARD} replace />;
      }
      if (isClientUser) {
        return <Navigate to={ROUTES.CLIENT_DASHBOARD} replace />;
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
                ? t.auth.deactivatedTitle
                : t.auth.noActiveSpaceTitle}
            </CardTitle>
            <CardDescription>
              {t.auth.connectedAs} <strong dir="ltr">{user?.email}</strong>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-obsidian/80">
            <p>
              {isAccountDeactivated
                ? t.auth.deactivatedDesc
                : t.auth.noActiveSpaceDesc}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button variant="obsidian" onClick={() => void signOut()}>
                {t.common.signOut}
              </Button>
              <Link to={ROUTES.HOME}>
                <Button variant="outline">{t.auth.backHome}</Button>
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
        title: t.auth.loginSuccessTitle,
        description: t.auth.loginSuccessDesc,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : t.auth.loginErrorTitle;
      setAuthError(message);
      notify({
        tone: 'error',
        title: t.auth.loginErrorTitle,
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
            <CardTitle>{t.auth.loginTitle}</CardTitle>
            <CardDescription>{t.auth.loginDesc}</CardDescription>
          </CardHeader>

          <CardContent>
            {!isConfigured && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-sm border border-warning/35 bg-warning/10 p-3.5 text-xs text-obsidian"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <div>
                  <p className="font-semibold">{t.auth.supabaseMissingTitle}</p>
                  <p className="mt-0.5 text-obsidian/75">
                    {t.auth.supabaseMissingDesc}
                  </p>
                </div>
              </div>
            )}

            {throttle.isLocked && (
              <div
                role="alert"
                className="mb-5 rounded-sm border border-danger/35 bg-danger/10 p-3.5 text-xs font-medium text-danger"
              >
                {t.auth.throttleLockedPrefix}{' '}
                {Math.max(1, Math.ceil(throttle.remainingSeconds / 60))}{' '}
                {t.auth.throttleLockedSuffix}
              </div>
            )}

            {(authError || contextError) && !throttle.isLocked && (
              <div
                role="alert"
                className="mb-5 rounded-sm border border-danger/30 bg-danger/10 p-3.5 text-xs font-medium text-danger"
              >
                {authError || contextError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div>
                <Label htmlFor="login-email">{t.auth.emailLabel}</Label>
                <Input
                  id="login-email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  placeholder="couple@exemple.com"
                  className="mt-1.5"
                  {...register('email')}
                />
                <FieldError message={errors.email?.message} />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password">{t.auth.passwordLabel}</Label>
                  <Link
                    to={ROUTES.FORGOT_PASSWORD}
                    className="text-xs text-champagne-deep underline underline-offset-4 hover:text-obsidian"
                  >
                    {t.auth.forgotPasswordLink}
                  </Link>
                </div>
                <Input
                  id="login-password"
                  type="password"
                  dir="ltr"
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
                {t.auth.signInCta}
              </Button>
            </form>

            <p className="mt-6 border-t border-border-light pt-4 text-center text-xs text-stone-gray">
              {t.auth.noAccountBookingPrompt}{' '}
              <Link
                to={ROUTES.BOOKING}
                className="font-medium text-champagne-deep underline underline-offset-4"
              >
                {t.auth.noAccountBookingLink}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
