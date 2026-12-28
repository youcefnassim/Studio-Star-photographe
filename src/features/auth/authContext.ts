import { createContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { ClientUserRelationship, StudioRole } from '@/types/domain.types';

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type StudioMemberRow = Database['public']['Tables']['studio_members']['Row'];

export interface ClientMembership {
  clientId: string;
  relationship: ClientUserRelationship;
  coupleTitle: string;
}

export interface AuthContextValue {
  isConfigured: boolean;
  isLoading: boolean;
  error: string | null;
  session: Session | null;
  user: User | null;
  profile: ProfileRow | null;
  studioMember: StudioMemberRow | null;
  studioRole: StudioRole | null;
  studioPermissions: readonly string[] | null;
  clientMemberships: ClientMembership[];
  isAccountDeactivated: boolean;
  isPasswordRecovery: boolean;
  isStudioUser: boolean;
  isClientUser: boolean;
  clearPasswordRecovery: () => void;
  refreshAccountContext: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
