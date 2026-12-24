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
import { useToast } from '@/hooks/useToast';

export function ClientSettingsPage() {
  const { user, signOut } = useAuth();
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
        title: 'Mot de passe modifié',
        description: 'Votre nouveau mot de passe est actif dès maintenant.',
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de modifier le mot de passe.';
      setErrorMsg(msg);
      notify({ tone: 'error', title: 'Erreur', description: msg });
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-border-light pb-5">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
          Sécurité du Compte
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium text-obsidian sm:text-4xl">
          Paramètres
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-champagne-deep" />
              Changer mon mot de passe
            </CardTitle>
            <CardDescription>
              Utilisez au minimum 10 caractères avec majuscule, minuscule et chiffre.
            </CardDescription>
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
                <Label htmlFor="cs-pwd">Nouveau mot de passe</Label>
                <Input
                  id="cs-pwd"
                  type="password"
                  autoComplete="new-password"
                  className="mt-1.5"
                  {...register('password')}
                />
                <FieldError message={errors.password?.message} />
              </div>

              <div>
                <Label htmlFor="cs-confirm">Confirmer le mot de passe</Label>
                <Input
                  id="cs-confirm"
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
                isLoading={isSubmitting}
              >
                Mettre à jour le mot de passe
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-champagne-deep" />
              Session active &amp; Confidentialité
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-obsidian/80">
            <p>
              Connecté avec : <strong>{user?.email}</strong>
            </p>
            <p className="text-xs leading-relaxed text-stone-gray">
              Vos galeries et vidéos sont accessibles exclusivement par des URLs
              signées temporaires. Pour protéger votre confidentialité sur un
              appareil partagé, pensez à vous déconnecter en fin de consultation.
            </p>
            <Button
              variant="outline"
              leftIcon={<LogOut className="h-4 w-4" />}
              onClick={() => void signOut()}
            >
              Se déconnecter de cette session
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

