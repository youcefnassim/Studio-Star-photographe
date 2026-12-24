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

