export type StudioRole =
  | 'owner'
  | 'admin'
  | 'manager'
  | 'photographer'
  | 'editor';

export const ASSIGNABLE_PERMISSIONS = [
  'bookings:read',
  'bookings:write',
  'clients:read',
  'clients:write',
  'events:read_all',
  'events:read_assigned',
  'events:write',
  'albums:publish',
  'media:upload',
  'media:organize',
  'packages:manage',
  'payments:read',
  'payments:write',
  'team:manage',
  'audit_logs:read',
] as const;

const ASSIGNABLE_SET = new Set<string>(ASSIGNABLE_PERMISSIONS);

const ROLE_DEFAULT_PERMISSIONS: Record<StudioRole, ReadonlySet<string>> = {
  owner: new Set(['studio:settings:manage', 'team:roles:assign_owner', ...ASSIGNABLE_PERMISSIONS]),
  admin: new Set(ASSIGNABLE_PERMISSIONS),
  manager: new Set([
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
  ]),
  photographer: new Set(['events:read_assigned', 'media:upload', 'media:organize']),
  editor: new Set(['events:read_assigned', 'media:upload', 'media:organize']),
};

export interface StudioMemberAuthRecord {
  id?: string;
  role: string;
  is_active: boolean;
  permissions?: string[] | null;
}

export function sanitizeAssignablePermissions(
  raw: unknown,
): string[] | null {
  if (!Array.isArray(raw)) return null;
  const cleaned = Array.from(
    new Set(
      raw
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter((perm) => ASSIGNABLE_SET.has(perm)),
    ),
  );
  return cleaned;
}

export function memberHasPermission(
  member: StudioMemberAuthRecord | null | undefined,
  permission: string,
): boolean {
  if (!member || !member.is_active) return false;
  if (member.role === 'owner') return true;

  if (
    permission === 'studio:settings:manage' ||
    permission === 'team:roles:assign_owner'
  ) {
    return false;
  }

  if (Array.isArray(member.permissions)) {
    return member.permissions.includes(permission);
  }

  const defaults = ROLE_DEFAULT_PERMISSIONS[member.role as StudioRole];
  return defaults ? defaults.has(permission) : false;
}

export function getEffectivePermissions(
  member: StudioMemberAuthRecord | null | undefined,
): Set<string> {
  if (!member || !member.is_active) return new Set();
  if (member.role === 'owner') {
    return new Set([
      'studio:settings:manage',
      'team:roles:assign_owner',
      ...ASSIGNABLE_PERMISSIONS,
    ]);
  }
  if (Array.isArray(member.permissions)) {
    return new Set(
      member.permissions.filter((perm) => ASSIGNABLE_SET.has(perm)),
    );
  }
  return new Set(ROLE_DEFAULT_PERMISSIONS[member.role as StudioRole] ?? []);
}

