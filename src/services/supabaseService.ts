import type { PostgrestError } from '@supabase/supabase-js';

export class ServiceError extends Error {
  readonly code?: string;
  readonly details?: string;

  constructor(message: string, code?: string, details?: string) {
    super(message);
    this.name = 'ServiceError';
    this.code = code;
    this.details = details;
  }
}

/**
 * Normalise les erreurs Postgrest / Edge Functions pour l'interface utilisateur.
 */
export function normalizeServiceError(
  error: unknown,
  fallbackMessage = 'Une erreur technique est survenue.',
): ServiceError {
  if (error instanceof ServiceError) {
    return error;
  }

  if (typeof error === 'object' && error !== null && 'message' in error) {
    const pgError = error as Partial<PostgrestError>;
    return new ServiceError(
      pgError.message || fallbackMessage,
      pgError.code,
      pgError.details,
    );
  }

  if (error instanceof Error) {
    return new ServiceError(error.message);
  }

  return new ServiceError(fallbackMessage);
}

/**
 * Extrait le vrai message d'erreur JSON renvoyé par une Supabase Edge Function
 * au lieu du générique "Edge Function returned a non-2xx status code".
 */
export async function normalizeEdgeFunctionError(
  error: unknown,
  fallbackMessage = 'Une erreur technique est survenue.',
): Promise<ServiceError> {
  if (typeof error === 'object' && error !== null && 'context' in error) {
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      try {
        const body = (await ctx.json()) as { error?: string; message?: string };
        const serverMsg = body?.error || body?.message;
        if (serverMsg && typeof serverMsg === 'string') {
          return new ServiceError(serverMsg);
        }
      } catch {
        // Réponse non JSON ou déjà consommée : fallback ci-dessous
      }
    }
  }

  return normalizeServiceError(error, fallbackMessage);
}

