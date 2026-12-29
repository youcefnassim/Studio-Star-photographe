import { describe, expect, it } from 'vitest';
import {
  hasStudioPermission,
  STUDIO_ROLE_LABELS,
  type StudioPermission,
} from '@/lib/permissions/roles';
import type { StudioRole } from '@/types/domain.types';

const ALL_ROLES: StudioRole[] = [
  'owner',
  'admin',
  'manager',
  'photographer',
  'editor',
];

const ALL_PERMISSIONS: StudioPermission[] = [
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
];

describe('RBAC — hasStudioPermission', () => {
  it('refuse toute permission sans rôle actif', () => {
    for (const perm of ALL_PERMISSIONS) {
      expect(hasStudioPermission(null, perm)).toBe(false);
      expect(hasStudioPermission(undefined, perm)).toBe(false);
    }
  });

  it('accorde le contrôle complet au rôle owner', () => {
    for (const perm of ALL_PERMISSIONS) {
      expect(hasStudioPermission('owner', perm)).toBe(true);
    }
  });

  it('empêche admin de gérer les paramètres sensibles ou le rôle owner', () => {
    expect(hasStudioPermission('admin', 'studio:settings:manage')).toBe(false);
    expect(hasStudioPermission('admin', 'team:roles:assign_owner')).toBe(false);
    expect(hasStudioPermission('admin', 'team:manage')).toBe(true);
    expect(hasStudioPermission('admin', 'payments:write')).toBe(true);
    expect(hasStudioPermission('admin', 'audit_logs:read')).toBe(true);
  });

  it('limite manager aux opérations clients, réservations, événements et finances', () => {
    expect(hasStudioPermission('manager', 'clients:write')).toBe(true);
    expect(hasStudioPermission('manager', 'bookings:write')).toBe(true);
    expect(hasStudioPermission('manager', 'events:write')).toBe(true);
    expect(hasStudioPermission('manager', 'payments:write')).toBe(true);
    expect(hasStudioPermission('manager', 'albums:publish')).toBe(true);
    expect(hasStudioPermission('manager', 'team:manage')).toBe(false);
    expect(hasStudioPermission('manager', 'packages:manage')).toBe(false);
    expect(hasStudioPermission('manager', 'audit_logs:read')).toBe(false);
    expect(hasStudioPermission('manager', 'studio:settings:manage')).toBe(false);
  });

  it('isole photographer et editor des finances, clients globaux, équipe et publication', () => {
    for (const role of ['photographer', 'editor'] as const) {
      expect(hasStudioPermission(role, 'events:read_assigned')).toBe(true);
      expect(hasStudioPermission(role, 'media:upload')).toBe(true);
      expect(hasStudioPermission(role, 'media:organize')).toBe(true);

      expect(hasStudioPermission(role, 'events:read_all')).toBe(false);
      expect(hasStudioPermission(role, 'clients:read')).toBe(false);
      expect(hasStudioPermission(role, 'bookings:read')).toBe(false);
      expect(hasStudioPermission(role, 'payments:read')).toBe(false);
      expect(hasStudioPermission(role, 'albums:publish')).toBe(false);
      expect(hasStudioPermission(role, 'team:manage')).toBe(false);
      expect(hasStudioPermission(role, 'audit_logs:read')).toBe(false);
    }
  });

  it('fournit un libellé français pour chaque rôle', () => {
    for (const role of ALL_ROLES) {
      expect(STUDIO_ROLE_LABELS[role].length).toBeGreaterThan(2);
    }
    for (const perm of ALL_PERMISSIONS) {
      expect(hasStudioPermission('owner', perm, ['clients:read'])).toBe(true);
    }
  });

  it('applique les accès limités personnalisés côté membre non-owner', () => {
    const limited = ['events:read_assigned', 'media:upload'] as const;

    expect(hasStudioPermission('admin', 'events:read_assigned', limited)).toBe(true);
    expect(hasStudioPermission('admin', 'media:upload', limited)).toBe(true);
    expect(hasStudioPermission('admin', 'payments:read', limited)).toBe(false);
    expect(hasStudioPermission('admin', 'clients:write', limited)).toBe(false);
    expect(hasStudioPermission('admin', 'team:manage', limited)).toBe(false);

    // Même si quelqu'un injecte studio:settings:manage dans customPermissions, c'est toujours bloqué
    expect(
      hasStudioPermission('admin', 'studio:settings:manage', [
        'studio:settings:manage',
        'team:roles:assign_owner',
      ]),
    ).toBe(false);
    expect(
      hasStudioPermission('admin', 'team:roles:assign_owner', [
        'team:roles:assign_owner',
      ]),
    ).toBe(false);
  });

  it('implique events:read_assigned lorsque events:read_all est accordé', () => {
    expect(
      hasStudioPermission('photographer', 'events:read_assigned', [
        'events:read_all',
      ]),
    ).toBe(true);
    expect(
      hasStudioPermission('photographer', 'events:read_all', [
        'events:read_assigned',
      ]),
    ).toBe(false);
  });
});

