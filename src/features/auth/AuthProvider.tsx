import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  AuthContext,
  type AuthContextValue,
  type ClientMembership,
  type ProfileRow,
  type StudioMemberRow,
} from '@/features/auth/authContext';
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

  const loadAccountContext = useCallback(async (userId: string | undefined) => {
    const supabase = getSupabaseClient();
    if (!supabase || !userId) {
      setProfile(null);
      setStudioMember(null);
      setClientMemberships([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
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

      if (profileRes.error) throw profileRes.error;
      if (memberRes.error) throw memberRes.error;
      if (clientLinksRes.error) throw clientLinksRes.error;

      const loadedProfile = profileRes.data ?? null;
      setProfile(loadedProfile);

      // Si le profil est explicitement désactivé, bloquer tout accès rôle/client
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
      const message =
        err instanceof Error
          ? err.message
          : 'Impossible de charger les autorisations du compte.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return;
    }

    let isMounted = true;

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!isMounted) return;
      if (sessionError) {
        setError(sessionError.message);
        setIsLoading(false);
        return;
      }
      setSession(data.session);
      void loadAccountContext(data.session?.user?.id);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }
      setSession(nextSession);
      void loadAccountContext(nextSession?.user?.id);
    });

    return () => {
      isMounted = false;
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
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setStudioMember(null);
    setClientMemberships([]);
    setIsPasswordRecovery(false);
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
