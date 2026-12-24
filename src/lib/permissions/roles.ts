import type { StudioRole } from '@/types/domain.types';

export type StudioPermission =
  | 'studio:settings:manage'
  | 'team:manage'
  | 'team:roles:assign_owner'
  | 'clients:read'
  | 'clients:write'
  | 'bookings:read'
  | 'bookings:write'
  | 'events:read_all'
  | 'events:read_assigned'
  | 'events:write'
  | 'albums:publish'
  | 'media:upload'
  | 'media:organize'
  | 'packages:manage'
  | 'payments:read'
  | 'payments:write'
  | 'audit_logs:read';

/**
 * Matrice UI des permissions par rôle studio.
 * RAPPEL SÉCURITÉ : Cette matrice sert uniquement à l'affichage ergonomique de l'interface.
 * Toutes les vérifications d'autorité sont appliquées par PostgreSQL RLS et les Edge Functions.
 */
const ROLE_PERMISSION_MAP: Record<StudioRole, ReadonlyArray<StudioPermission>> =
  {
    owner: [
      'studio:settings:manage',
      'team:manage',
      'team:roles:assign_owner',
      'clients:read',
      'clients:write',
      'bookings:read',
      'bookings:write',
      'events:read_all',
      'events:read_assigned',
      'events:write',
      'albums:publish',
      'media:upload',
      'media:organize',
      'packages:manage',
      'payments:read',
      'payments:write',
      'audit_logs:read',
    ],
    admin: [
      'team:manage',
      'clients:read',
      'clients:write',
      'bookings:read',
      'bookings:write',
      'events:read_all',
      'events:read_assigned',
      'events:write',
      'albums:publish',
      'media:upload',
      'media:organize',
      'packages:manage',
      'payments:read',
      'payments:write',
      'audit_logs:read',
    ],
    manager: [
      'clients:read',
      'clients:write',
      'bookings:read',
      'bookings:write',
      'events:read_all',
      'events:read_assigned',
      'events:write',
      'albums:publish',
      'payments:read',
      'payments:write',
    ],
    photographer: [
      'events:read_assigned',
      'media:upload',
      'media:organize',
    ],
    editor: [
      'events:read_assigned',
      'media:upload',
      'media:organize',
    ],
  };

export const STUDIO_ROLE_LABELS: Record<StudioRole, string> = {
  owner: 'Fondateur / Owner',
  admin: 'Administrateur',
  manager: 'Manager Studio',
  photographer: 'Photographe',
  editor: 'Monteur / Éditeur',
};

export function hasStudioPermission(
  role: StudioRole | null | undefined,
  permission: StudioPermission,
): boolean {
  if (!role) return false;
  return ROLE_PERMISSION_MAP[role].includes(permission);
}

