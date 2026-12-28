-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612240004 : DROITS DATA API (LEAST PRIVILEGE)
-- Description : Accorde explicitement les privilèges SQL strictement nécessaires
-- aux rôles anon / authenticated sur les tables protégées par RLS (les nouveaux
-- projets Supabase n'accordent plus automatiquement SELECT/INSERT/UPDATE/DELETE).
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Tables publiques (protégées par RLS)
GRANT SELECT ON public.packages TO anon, authenticated;
GRANT INSERT, UPDATE ON public.packages TO authenticated;

GRANT SELECT, INSERT ON public.testimonials TO anon, authenticated;
GRANT UPDATE, DELETE ON public.testimonials TO authenticated;

-- Tables authentifiées (protégées par RLS + triggers anti-escalade)
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.studio_members TO authenticated;
GRANT SELECT, UPDATE ON public.team_invitations TO authenticated;

GRANT SELECT, INSERT, UPDATE ON public.clients TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_internal_notes TO authenticated;
GRANT SELECT, UPDATE ON public.client_users TO authenticated;
GRANT SELECT, UPDATE ON public.client_invitations TO authenticated;

GRANT SELECT, UPDATE ON public.bookings TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_assignments TO authenticated;

GRANT SELECT, INSERT, UPDATE ON public.albums TO authenticated;
GRANT SELECT, UPDATE ON public.media TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.favorites TO authenticated;

-- Paiements immuables (pas de DELETE)
GRANT SELECT, INSERT, UPDATE ON public.payments TO authenticated;

-- Notifications (lecture + marquage lu uniquement, bloqué par trigger)
GRANT SELECT, UPDATE ON public.notifications TO authenticated;

-- Audit append-only (lecture owner/admin uniquement)
GRANT SELECT ON public.audit_logs TO authenticated;

-- Paramètres studio (lecture équipe, écriture owner)
GRANT SELECT, INSERT, UPDATE ON public.studio_settings TO authenticated;

