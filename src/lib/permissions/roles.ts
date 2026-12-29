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

export interface AssignablePermissionMeta {
  key: StudioPermission;
  label: string;
  description: string;
  group: string;
}

export const ASSIGNABLE_TEAM_PERMISSIONS: readonly AssignablePermissionMeta[] = [
  {
    key: 'events:read_assigned',
    label: 'Événements assignés',
    description: 'Voir uniquement les événements qui lui sont attribués',
    group: 'Événements & Albums',
  },
  {
    key: 'events:read_all',
    label: 'Tous les événements',
    description: 'Voir tout le planning du studio',
    group: 'Événements & Albums',
  },
  {
    key: 'events:write',
    label: 'Créer / modifier événements & contrats',
    description: 'Planifier événements, affectations et contrats',
    group: 'Événements & Albums',
  },
  {
    key: 'media:upload',
    label: 'Importer photos & vidéos',
    description: 'Uploader des médias privés sur Cloudflare R2',
    group: 'Événements & Albums',
  },
  {
    key: 'media:organize',
    label: 'Organiser les albums',
    description: 'Créer des brouillons, trier et choisir la couverture',
    group: 'Événements & Albums',
  },
  {
    key: 'albums:publish',
    label: 'Publier / archiver les albums',
    description: 'Rendre un album visible aux mariés',
    group: 'Événements & Albums',
  },
  {
    key: 'bookings:read',
    label: 'Consulter les réservations',
    description: 'Voir les demandes publiques reçues',
    group: 'Clients & Réservations',
  },
  {
    key: 'bookings:write',
    label: 'Traiter & convertir réservations',
    description: 'Changer les statuts et créer un événement depuis une demande',
    group: 'Clients & Réservations',
  },
  {
    key: 'clients:read',
    label: 'Consulter les dossiers clients',
    description: 'Accéder aux fiches couples et coordonnées',
    group: 'Clients & Réservations',
  },
  {
    key: 'clients:write',
    label: 'Créer / inviter des clients',
    description: 'Modifier les fiches couples, envoyer invitations et notifications',
    group: 'Clients & Réservations',
  },
  {
    key: 'packages:manage',
    label: 'Site vitrine, Portfolio & Formules',
    description: 'Gérer portfolio, photos du site, couleurs, avis et tarifs',
    group: 'Site & Finances',
  },
  {
    key: 'payments:read',
    label: 'Consulter les paiements',
    description: 'Voir les encaissements et soldes clients',
    group: 'Site & Finances',
  },
  {
    key: 'payments:write',
    label: 'Enregistrer / annuler paiements',
    description: 'Saisir acomptes, soldes et remboursements',
    group: 'Site & Finances',
  },
  {
    key: 'team:manage',
    label: 'Gérer l’équipe',
    description: 'Inviter et modifier les membres non-owner',
    group: 'Administration limitée',
  },
  {
    key: 'audit_logs:read',
    label: 'Journal d’audit',
    description: 'Consulter l’historique des actions sensibles',
    group: 'Administration limitée',
  },
];

export function getDefaultPermissionsForRole(role: StudioRole): StudioPermission[] {
  return ROLE_PERMISSION_MAP[role].filter(
    (perm) =>
      perm !== 'studio:settings:manage' && perm !== 'team:roles:assign_owner',
  );
}

export function hasStudioPermission(
  role: StudioRole | null | undefined,
  permission: StudioPermission,
  customPermissions?: readonly string[] | null,
): boolean {
  if (!role) return false;
  if (role === 'owner') return true;
  if (
    permission === 'studio:settings:manage' ||
    permission === 'team:roles:assign_owner'
  ) {
    return false;
  }
  if (Array.isArray(customPermissions)) {
    if (customPermissions.includes(permission)) return true;
    // events:read_all implique la lecture des événements assignés
    if (
      permission === 'events:read_assigned' &&
      customPermissions.includes('events:read_all')
    ) {
      return true;
    }
    return false;
  }
  return ROLE_PERMISSION_MAP[role].includes(permission);
}

