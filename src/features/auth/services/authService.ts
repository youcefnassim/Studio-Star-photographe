import { env, isSupabaseConfigured } from '@/lib/env';
import { getSupabaseClient, requireSupabaseClient } from '@/lib/supabase/client';
import { checkLeakedPasswordClient } from '@/features/auth/utils/leakedPassword';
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
    const isInvalidCreds =
      error.code === 'invalid_credentials' ||
      error.message === 'Invalid login credentials';

    if (!isInvalidCreds) {
      throw normalizeServiceError(
        error,
        'Connexion impossible pour le moment. Vérifiez votre réseau et réessayez.',
      );
    }

    const nextState = recordFailedLoginAttempt();
    if (nextState.isLocked) {
      throw new ServiceError(
        'Identifiants invalides. Accès temporairement bloqué pendant 15 minutes suite à plusieurs échecs.',
        'TOO_MANY_ATTEMPTS',
      );
    }

    const baseMessage = 'Email ou mot de passe incorrect.';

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
  const baseOrigin =
    env.appUrl !== 'http://localhost:5173'
      ? env.appUrl
      : typeof window !== 'undefined'
        ? window.location.origin
        : env.appUrl;
  const redirectTo = `${baseOrigin.replace(/\/+$/, '')}/reset-password`;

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
  const hibpResult = await checkLeakedPasswordClient(newPassword);
  if (hibpResult.breached) {
    throw new ServiceError(
      'Ce mot de passe apparaît dans une fuite de données connue (HaveIBeenPwned). Veuillez en choisir un autre plus unique.',
      'LEAKED_PASSWORD',
    );
  }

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
  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      await supabase.auth.signOut({ scope: 'local' });
    }
  } catch {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // L'état React local est systématiquement nettoyé par AuthProvider
    }
  }
}

