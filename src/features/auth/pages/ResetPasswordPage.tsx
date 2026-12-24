import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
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
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/features/auth/schemas/authSchemas';
import { updateAuthenticatedUserPassword } from '@/features/auth/services/authService';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';

export function ResetPasswordPage() {
  const { isLoading, session, clearPasswordRecovery, isStudioUser, isClientUser } =
    useAuth();
  const { t } = useI18n();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
  });

  if (isLoading) {
    return (
      <LoadingState
        variant="fullscreen"
        label={t.auth.verifyingSession}
      />
    );
  }

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setSubmitError(null);
    try {
      await updateAuthenticatedUserPassword(values.password);
      clearPasswordRecovery();
      notify({
        tone: 'success',
        title: t.auth.resetSuccessTitle,
        description: t.auth.resetSuccessDesc,
      });
      if (isStudioUser) {
        navigate(ROUTES.ADMIN_DASHBOARD, { replace: true });
      } else if (isClientUser) {
        navigate(ROUTES.CLIENT_DASHBOARD, { replace: true });
      } else {
        navigate(ROUTES.LOGIN, { replace: true });
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Impossible de modifier le mot de passe.',
      );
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

        {!session ? (
          <ErrorState
            title={t.auth.resetExpiredTitle}
            description={t.auth.resetExpiredDesc}
          />
        ) : (
          <Card>
            <CardHeader>
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-sm bg-obsidian text-champagne">
                <KeyRound className="h-4 w-4" />
              </div>
              <CardTitle>{t.auth.resetTitle}</CardTitle>
              <CardDescription>{t.auth.resetDesc}</CardDescription>
            </CardHeader>
            <CardContent>
              {submitError && (
                <div
                  role="alert"
                  className="mb-4 rounded-sm border border-danger/30 bg-danger/10 p-3 text-xs font-medium text-danger"
                >
                  {submitError}
                </div>
              )}

              <form
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-4"
                noValidate
              >
                <div>
                  <Label htmlFor="new-password">{t.auth.passwordLabel}</Label>
                  <Input
                    id="new-password"
                    type="password"
                    dir="ltr"
                    autoComplete="new-password"
                    className="mt-1.5"
                    {...register('password')}
                  />
                  <FieldError message={errors.password?.message} />
                </div>

                <div>
                  <Label htmlFor="confirm-password">
                    {t.auth.confirmPasswordLabel}
                  </Label>
                  <Input
                    id="confirm-password"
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
                  {t.auth.resetSubmit}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {!session && (
          <div className="mt-4 text-center">
            <Link to={ROUTES.FORGOT_PASSWORD}>
              <Button variant="champagne" size="sm">
                {t.auth.resetRequestNew}
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

