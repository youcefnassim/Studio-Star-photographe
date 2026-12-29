import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { queryClient } from '@/app/providers/queryClient';
import {
  AuthContext,
  type AuthContextValue,
  type ClientMembership,
  type ProfileRow,
  type StudioMemberRow,
} from '@/features/auth/authContext';
import { signOutCurrentSession } from '@/features/auth/services/authService';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseClient } from '@/lib/supabase/client';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [studioMember, setStudioMember] = useState<StudioMemberRow | null>(null);
  const [clientMemberships, setClientMemberships] = useState<ClientMembership[]>([]);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const requestIdRef = useRef(0);
  const loadedUserIdRef = useRef<string | undefined>(undefined);

  const loadAccountContext = useCallback(
    async (userId: string | undefined, opts?: { silent?: boolean }) => {
      const requestId = ++requestIdRef.current;
      const supabase = getSupabaseClient();

      if (!supabase || !userId) {
        loadedUserIdRef.current = undefined;
        setProfile(null);
        setStudioMember(null);
        setClientMemberships([]);
        setError(null);
        setIsLoading(false);
        return;
      }

      if (!opts?.silent) {
        setIsLoading(true);
      }
      setError(null);

      try {
        const [profileRes, memberRes, clientLinksRes] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
          supabase
            .from('studio_members')
            .select('*')
            .eq('profile_id', userId)
            .eq('is_active', true)
            .maybeSingle(),
          supabase
            .from('client_users')
            .select('client_id, relationship, is_active')
            .eq('profile_id', userId)
            .eq('is_active', true),
        ]);

        if (requestId !== requestIdRef.current) return;

        if (profileRes.error) throw profileRes.error;
        if (memberRes.error) throw memberRes.error;
        if (clientLinksRes.error) throw clientLinksRes.error;

        const loadedProfile = profileRes.data ?? null;
        loadedUserIdRef.current = userId;
        setProfile(loadedProfile);

        if (loadedProfile && !loadedProfile.is_active) {
          setStudioMember(null);
          setClientMemberships([]);
          return;
        }

        setStudioMember(memberRes.data ?? null);

        const activeLinks = clientLinksRes.data ?? [];
        if (activeLinks.length > 0) {
          const clientIds = activeLinks.map((link) => link.client_id);
          const clientsRes = await supabase
            .from('clients')
            .select('id, couple_title')
            .in('id', clientIds)
            .eq('is_archived', false);

          if (requestId !== requestIdRef.current) return;
          if (clientsRes.error) throw clientsRes.error;

          const titleById = new Map(
            (clientsRes.data ?? []).map((c) => [c.id, c.couple_title]),
          );

          setClientMemberships(
            activeLinks
              .filter((link) => titleById.has(link.client_id))
              .map((link) => ({
                clientId: link.client_id,
                relationship: link.relationship,
                coupleTitle: titleById.get(link.client_id) ?? 'Dossier Client',
              })),
          );
        } else {
          setClientMemberships([]);
        }
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Impossible de charger les autorisations du compte.';
        setProfile(null);
        setStudioMember(null);
        setClientMemberships([]);
        setError(message);
      } finally {
        if (requestId === requestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return;
    }

    let isMounted = true;
    let deferredTimer: number | undefined;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;

      const nextUserId = nextSession?.user?.id;
      const prevUserId = loadedUserIdRef.current;

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
        queryClient.clear();
      } else if (prevUserId && nextUserId && prevUserId !== nextUserId) {
        queryClient.clear();
      }

      setSession(nextSession);

      // Éviter le démontage complet de l'UI à chaque TOKEN_REFRESHED
      if (event === 'TOKEN_REFRESHED' && prevUserId === nextUserId) {
        return;
      }

      const isSilent =
        event === 'USER_UPDATED' && Boolean(prevUserId) && prevUserId === nextUserId;

      if (deferredTimer !== undefined) {
        window.clearTimeout(deferredTimer);
      }
      // Différer hors pile synchrone onAuthStateChange pour éviter tout deadlock auth-js
      deferredTimer = window.setTimeout(() => {
        if (!isMounted) return;
        void loadAccountContext(nextUserId, { silent: isSilent });
      }, 0);
    });

    return () => {
      isMounted = false;
      if (deferredTimer !== undefined) {
        window.clearTimeout(deferredTimer);
      }
      subscription.unsubscribe();
    };
  }, [loadAccountContext]);

  const refreshAccountContext = useCallback(async () => {
    await loadAccountContext(session?.user?.id);
  }, [loadAccountContext, session?.user?.id]);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await signOutCurrentSession();
    } finally {
      requestIdRef.current += 1;
      loadedUserIdRef.current = undefined;
      queryClient.clear();
      setSession(null);
      setProfile(null);
      setStudioMember(null);
      setClientMemberships([]);
      setIsPasswordRecovery(false);
      setError(null);
      setIsLoading(false);
    }
  }, []);

  const isAccountDeactivated = Boolean(profile && !profile.is_active);
  const isStudioUser = Boolean(!isAccountDeactivated && studioMember?.is_active);
  const isClientUser = Boolean(
    !isAccountDeactivated && clientMemberships.length > 0,
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      isConfigured: isSupabaseConfigured,
      isLoading,
      error,
      session,
      user: session?.user ?? null,
      profile,
      studioMember,
      studioRole: isStudioUser && studioMember ? studioMember.role : null,
      studioPermissions:
        isStudioUser && studioMember ? studioMember.permissions : null,
      clientMemberships: isClientUser ? clientMemberships : [],
      isAccountDeactivated,
      isPasswordRecovery,
      isStudioUser,
      isClientUser,
      clearPasswordRecovery,
      refreshAccountContext,
      signOut,
    }),
    [
      isLoading,
      error,
      session,
      profile,
      studioMember,
      clientMemberships,
      isAccountDeactivated,
      isPasswordRecovery,
      isStudioUser,
      isClientUser,
      clearPasswordRecovery,
      refreshAccountContext,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
