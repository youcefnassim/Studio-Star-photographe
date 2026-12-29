import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Clock, MailCheck, ShieldCheck } from 'lucide-react';
import { ROUTES, routeBuilders } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { ErrorState, LoadingState } from '@/components/ui/DataState';
import { FieldError, Input, Label } from '@/components/ui/FormControls';
import {
  acceptInvitationNewAccountSchema,
  type AcceptInvitationNewAccountValues,
} from '@/features/auth/schemas/authSchemas';
import {
  acceptInvitationAsAuthenticatedUser,
  inspectInvitationToken,
  registerAndAcceptInvitation,
} from '@/features/auth/services/invitationService';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';
import { formatDateFr } from '@/utils/statusLabels';

export function AcceptInvitationPage() {
  const { token = '' } = useParams<{ token: string }>();
  const { session, user, refreshAccountContext, signOut } = useAuth();
  const { locale, t } = useI18n();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [accepting, setAccepting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    data: inspection,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['invitation-inspect', token],
    queryFn: () => inspectInvitationToken(token),
    enabled: token.length >= 16,
    retry: false,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AcceptInvitationNewAccountValues>({
    resolver: zodResolver(acceptInvitationNewAccountSchema),
  });

  const handleAcceptAuthenticated = async () => {
    setActionError(null);
    setAccepting(true);
    try {
      const result = await acceptInvitationAsAuthenticatedUser(token);
      await refreshAccountContext();
      notify({
        tone: 'success',
        title: t.auth.inviteAcceptSuccessTitle,
        description: t.auth.inviteAcceptSuccessDesc,
      });
      navigate(result.redirectTo, { replace: true });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : t.auth.inviteInvalidDesc,
      );
    } finally {
      setAccepting(false);
    }
  };

  const handleActivateNewAccount = async (
    values: AcceptInvitationNewAccountValues,
  ) => {
    setActionError(null);
    try {
      const result = await registerAndAcceptInvitation({
        token,
        fullName: values.full_name,
        phone: values.phone || undefined,
        password: values.password,
      });

      notify({
        tone: 'success',
        title: t.auth.inviteAcceptSuccessTitle,
        description: t.auth.inviteAcceptSuccessDesc,
      });

      if (result.requiresSignIn) {
        navigate(ROUTES.LOGIN, { replace: true });
      } else {
        await refreshAccountContext();
        navigate(result.redirectTo, { replace: true });
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : t.auth.inviteInvalidDesc,
      );
    }
  };

  const handleSignInAndReturn = () => {
    navigate(
      `${ROUTES.LOGIN}?redirect=${encodeURIComponent(routeBuilders.invite(token))}`,
    );
  };

  return (
    <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-ivory px-4 py-14">
      <div className="w-full max-w-lg">
        <div className="mb-8 text-center">
          <Link to={ROUTES.HOME} className="inline-block">
            <BrandLogo tone="dark" showTagline />
          </Link>
        </div>

        {token.length < 16 ? (
          <ErrorState
            title={t.auth.inviteInvalidTitle}
            description={t.auth.inviteInvalidDesc}
          />
        ) : isLoading ? (
          <LoadingState rows={3} label={t.auth.verifyingSession} />
        ) : isError || !inspection ? (
          <ErrorState
            title={t.auth.inviteInvalidTitle}
            description={
              error instanceof Error ? error.message : t.auth.inviteInvalidDesc
            }
            onRetry={() => void refetch()}
          />
        ) : inspection.status !== 'pending' ? (
          <Card>
            <CardHeader>
              <Badge tone={inspection.status === 'accepted' ? 'success' : 'danger'}>
                {t.statuses.invitation[inspection.status] ?? inspection.status}
              </Badge>
              <CardTitle className="mt-2">
                {inspection.status === 'accepted'
                  ? t.auth.inviteAcceptedTitle
                  : t.auth.inviteExpiredTitle}
              </CardTitle>
              <CardDescription>
                {inspection.status === 'accepted'
                  ? t.auth.inviteAcceptedDesc
                  : t.auth.inviteExpiredDesc}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link to={ROUTES.LOGIN}>
                <Button variant="champagne" className="w-full">
                  {t.auth.inviteGoLogin}
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <Badge tone="champagne">
                  {inspection.kind === 'client'
                    ? t.auth.inviteClientBadge
                    : t.auth.inviteTeamBadge}
                </Badge>
                <span className="inline-flex items-center gap-1 text-xs text-stone-gray">
                  <Clock className="h-3.5 w-3.5" />
                  {t.auth.inviteExpires} {formatDateFr(inspection.expiresAt, locale)}
                </span>
              </div>
              <CardTitle className="mt-2">{inspection.targetLabel}</CardTitle>
              <CardDescription>
                {t.auth.inviteFor}{' '}
                <strong dir="ltr">{inspection.maskedEmail}</strong>
                {inspection.studioRole
                  ? ` · ${t.auth.inviteRole} ${t.statuses.studioRole[inspection.studioRole]}`
                  : ''}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              {actionError && (
                <div
                  role="alert"
                  className="rounded-sm border border-danger/30 bg-danger/10 p-3.5 text-xs font-medium text-danger"
                >
                  {actionError}
                </div>
              )}

              {session ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-sm border border-champagne/35 bg-champagne/10 p-4 text-xs text-obsidian">
                    <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-champagne-deep" />
                    <div>
                      <p className="font-semibold">
                        {t.auth.inviteActiveSession}{' '}
                        <span dir="ltr">{user?.email}</span>
                      </p>
                      <p className="mt-1 text-obsidian/75">
                        {t.auth.inviteSessionCheck}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Button
                      variant="champagne"
                      className="flex-1"
                      isLoading={accepting}
                      leftIcon={<CheckCircle2 className="h-4 w-4" />}
                      onClick={() => void handleAcceptAuthenticated()}
                    >
                      {t.auth.inviteAcceptBtn}
                    </Button>
                    <Button variant="outline" onClick={() => void signOut()}>
                      {t.auth.inviteSwitchAccount}
                    </Button>
                  </div>
                </div>
              ) : inspection.hasExistingAccountHint ? (
                <div className="space-y-4">
                  <p className="text-sm text-obsidian/80">
                    {t.auth.inviteExistingAccountDesc}
                  </p>
                  <Button
                    variant="champagne"
                    className="w-full"
                    onClick={handleSignInAndReturn}
                  >
                    {t.auth.inviteSignInToAccept}
                  </Button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit(handleActivateNewAccount)}
                  className="space-y-4"
                  noValidate
                >
                  <p className="flex items-center gap-2 text-xs text-stone-gray">
                    <ShieldCheck className="h-4 w-4 text-champagne-deep" />
                    {t.auth.inviteActivateHint}
                  </p>

                  <div>
                    <Label htmlFor="invite-name">{t.auth.inviteFullName}</Label>
                    <Input
                      id="invite-name"
                      placeholder="Sarah Benali"
                      className="mt-1.5"
                      {...register('full_name')}
                    />
                    <FieldError message={errors.full_name?.message} />
                  </div>

                  <div>
                    <Label htmlFor="invite-phone">
                      {t.auth.invitePhoneOptional}
                    </Label>
                    <Input
                      id="invite-phone"
                      type="tel"
                      dir="ltr"
                      placeholder="+213 550 00 00 00"
                      className="mt-1.5"
                      {...register('phone')}
                    />
                    <FieldError message={errors.phone?.message} />
                  </div>

                  <div>
                    <Label htmlFor="invite-password">
                      {t.auth.passwordLabel}
                    </Label>
                    <Input
                      id="invite-password"
                      type="password"
                      dir="ltr"
                      autoComplete="new-password"
                      className="mt-1.5"
                      {...register('password')}
                    />
                    <FieldError message={errors.password?.message} />
                  </div>

                  <div>
                    <Label htmlFor="invite-confirm">
                      {t.auth.confirmPasswordLabel}
                    </Label>
                    <Input
                      id="invite-confirm"
                      type="password"
                      dir="ltr"
                      autoComplete="new-password"
                      className="mt-1.5"
                      {...register('confirmPassword')}
                    />
                    <FieldError message={errors.confirmPassword?.message} />
                  </div>

                  <Button
                    type="submit"
                    variant="champagne"
                    className="w-full"
                    isLoading={isSubmitting}
                  >
                    {t.auth.inviteCreateAndAccept}
                  </Button>

                  <button
                    type="button"
                    onClick={handleSignInAndReturn}
                    className="block w-full text-center text-xs text-stone-gray underline underline-offset-4 hover:text-obsidian"
                  >
                    {t.auth.inviteAlreadyHaveAccount}
                  </button>
                </form>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
