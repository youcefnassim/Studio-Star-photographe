import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { FieldError, Input, Label } from '@/components/ui/FormControls';
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/features/auth/schemas/authSchemas';
import { updateAuthenticatedUserPassword } from '@/features/auth/services/authService';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';

export function ClientSettingsPage() {
  const { user, signOut } = useAuth();
  const { t } = useI18n();
  const { notify } = useToast();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setErrorMsg(null);
    try {
      await updateAuthenticatedUserPassword(values.password);
      reset();
      notify({
        tone: 'success',
        title: t.auth.resetSuccessTitle,
        description: t.auth.resetSuccessDesc,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.common.errorTitle;
      setErrorMsg(msg);
      notify({ tone: 'error', title: t.common.errorTitle, description: msg });
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-border-light pb-5">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
          {t.client.settingsKicker}
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium text-obsidian sm:text-4xl">
          {t.client.settingsTitle}
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-champagne-deep" />
              {t.client.changePasswordTitle}
            </CardTitle>
            <CardDescription>{t.client.changePasswordDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            {errorMsg && (
              <div
                role="alert"
                className="mb-4 rounded-sm border border-danger/30 bg-danger/10 p-3 text-xs text-danger"
              >
                {errorMsg}
              </div>
            )}

            <form
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-4"
              noValidate
            >
              <div>
                <Label htmlFor="cs-pwd">{t.auth.passwordLabel}</Label>
                <Input
                  id="cs-pwd"
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  className="mt-1.5"
                  {...register('password')}
                />
                <FieldError message={errors.password?.message} />
              </div>

              <div>
                <Label htmlFor="cs-confirm">{t.auth.confirmPasswordLabel}</Label>
                <Input
                  id="cs-confirm"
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
                isLoading={isSubmitting}
              >
                {t.client.updatePasswordBtn}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-champagne-deep" />
              {t.client.sessionCardTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-obsidian/80">
            <p>
              {t.client.connectedWith} <strong dir="ltr">{user?.email}</strong>
            </p>
            <p className="text-xs leading-relaxed text-stone-gray">
              {t.client.sessionPrivacyNote}
            </p>
            <Button
              variant="outline"
              leftIcon={<LogOut className="h-4 w-4 rtl:rotate-180" />}
              onClick={() => void signOut()}
            >
              {t.client.signOutSessionBtn}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

