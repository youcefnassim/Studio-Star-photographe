-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612240002 : DURCISSEMENT TRIGGERS
-- Description : Révoque l'exécution directe RPC (anon/authenticated/PUBLIC)
-- sur les fonctions triggers SECURITY DEFINER (elles restent exécutées
-- automatiquement par PostgreSQL lors des opérations DML).
-- ============================================================================

REVOKE EXECUTE ON FUNCTION public.audit_sensitive_changes() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_album_publication() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_media_storage_keys() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_notification_columns() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_profile_columns() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_studio_member_escalation() FROM PUBLIC, anon, authenticated;

