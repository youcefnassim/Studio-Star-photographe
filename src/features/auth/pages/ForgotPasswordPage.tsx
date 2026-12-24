import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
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
import { FieldError, Input, Label } from '@/components/ui/FormControls';
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from '@/features/auth/schemas/authSchemas';
import { requestPasswordReset } from '@/features/auth/services/authService';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';

export function ForgotPasswordPage() {
  const { isConfigured } = useAuth();
  const { t } = useI18n();
  const { notify } = useToast();
  const [sent, setSent] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setSubmitError(null);
    try {
      await requestPasswordReset(values.email);
      setSent(true);
      notify({
        tone: 'success',
        title: t.auth.forgotTitle,
        description: t.auth.forgotSentDesc,
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : t.common.errorTitle,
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

        <Card>
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-sm bg-obsidian text-champagne">
              <Mail className="h-4 w-4" />
            </div>
            <CardTitle>{t.auth.forgotTitle}</CardTitle>
            <CardDescription>{t.auth.forgotDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            {sent ? (
              <div className="space-y-4 text-sm text-obsidian/80">
                <div className="flex items-start gap-3 rounded-sm border border-success/30 bg-success/10 p-4">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                  <p>{t.auth.forgotSentDesc}</p>
                </div>
                <Link to={ROUTES.LOGIN} className="block">
                  <Button variant="obsidian" className="w-full">
                    {t.auth.backToLogin}
                  </Button>
                </Link>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-4"
                noValidate
              >
                {submitError && (
                  <div
                    role="alert"
                    className="rounded-sm border border-danger/30 bg-danger/10 p-3 text-xs font-medium text-danger"
                  >
                    {submitError}
                  </div>
                )}

                <div>
                  <Label htmlFor="forgot-email">{t.auth.emailLabel}</Label>
                  <Input
                    id="forgot-email"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    placeholder="vous@exemple.com"
                    className="mt-1.5"
                    {...register('email')}
                  />
                  <FieldError message={errors.email?.message} />
                </div>

                <Button
                  type="submit"
                  variant="champagne"
                  className="w-full"
                  isLoading={isSubmitting}
                  disabled={!isConfigured}
                >
                  {t.auth.forgotSubmit}
                </Button>

                <Link
                  to={ROUTES.LOGIN}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs text-stone-gray hover:text-obsidian"
                >
                  <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
                  {t.auth.backToLogin}
                </Link>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

