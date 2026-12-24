import { env, isSupabaseConfigured } from '@/lib/env';
import { getSupabaseClient, requireSupabaseClient } from '@/lib/supabase/client';
import {
  clearLoginAttempts,
  getLoginThrottleState,
  recordFailedLoginAttempt,
} from '@/features/auth/utils/loginThrottle';
import { normalizeServiceError, ServiceError } from '@/services/supabaseService';

export async function signInStudioOrClient(email: string, password: string) {
  const throttle = getLoginThrottleState();
  if (throttle.isLocked) {
    const minutes = Math.max(1, Math.ceil(throttle.remainingSeconds / 60));
    throw new ServiceError(
      `Trop de tentatives échouées. Veuillez patienter ${minutes} minute(s) avant de réessayer.`,
      'TOO_MANY_ATTEMPTS',
    );
  }

  const supabase = requireSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) {
    const nextState = recordFailedLoginAttempt();
    if (nextState.isLocked) {
      throw new ServiceError(
        'Identifiants invalides. Accès temporairement bloqué pendant 15 minutes suite à plusieurs échecs.',
        'TOO_MANY_ATTEMPTS',
      );
    }

    const baseMessage =
      error.message === 'Invalid login credentials'
        ? 'Email ou mot de passe incorrect.'
        : error.message;

    throw new ServiceError(
      nextState.attemptsRemaining <= 2
        ? `${baseMessage} (${nextState.attemptsRemaining} tentative(s) restante(s) avant temporisation).`
        : baseMessage,
      error.code,
    );
  }

  clearLoginAttempts();
  return data;
}

export async function requestPasswordReset(email: string): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new ServiceError(
      "Supabase n'est pas configuré dans .env.local.",
      'SUPABASE_NOT_CONFIGURED',
    );
  }

  const supabase = requireSupabaseClient();
  const redirectTo = `${env.appUrl.replace(/\/+$/, '')}/reset-password`;

  const { error } = await supabase.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
    { redirectTo },
  );

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible d’envoyer l’email de réinitialisation.',
    );
  }
}

export async function updateAuthenticatedUserPassword(
  newPassword: string,
): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase.auth.updateUser({ password: newPassword });

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de mettre à jour votre mot de passe.',
    );
  }
}

export async function signOutCurrentSession(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw normalizeServiceError(error, 'Erreur lors de la déconnexion.');
  }
}

