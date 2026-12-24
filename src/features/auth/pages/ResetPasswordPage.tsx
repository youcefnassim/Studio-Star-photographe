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
import { useToast } from '@/hooks/useToast';

export function ResetPasswordPage() {
  const { isLoading, session, clearPasswordRecovery, isStudioUser, isClientUser } =
    useAuth();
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
        label="Validation du lien de réinitialisation..."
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
        title: 'Mot de passe mis à jour',
        description: 'Votre nouveau mot de passe est actif.',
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
            title="Lien expiré ou invalide"
            description="Aucune session de réinitialisation active n'a été détectée. Veuillez demander un nouveau lien."
          />
        ) : (
          <Card>
            <CardHeader>
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-sm bg-obsidian text-champagne">
                <KeyRound className="h-4 w-4" />
              </div>
              <CardTitle>Nouveau mot de passe</CardTitle>
              <CardDescription>
                Choisissez un mot de passe d’au moins 10 caractères incluant
                majuscule, minuscule et chiffre.
              </CardDescription>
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
                  <Label htmlFor="new-password">Nouveau mot de passe</Label>
                  <Input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    className="mt-1.5"
                    {...register('password')}
                  />
                  <FieldError message={errors.password?.message} />
                </div>

                <div>
                  <Label htmlFor="confirm-password">Confirmer le mot de passe</Label>
                  <Input
                    id="confirm-password"
                    type="password"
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
                  Enregistrer le mot de passe
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {!session && (
          <div className="mt-4 text-center">
            <Link to={ROUTES.FORGOT_PASSWORD}>
              <Button variant="champagne" size="sm">
                Demander un nouveau lien
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

