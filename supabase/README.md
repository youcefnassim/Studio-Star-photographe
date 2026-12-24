# Supabase — Studio Photostar

Ce répertoire regroupe la configuration, les migrations PostgreSQL, les tests de sécurité RLS et les Edge Functions déployées sur Supabase :

## Migrations (`supabase/migrations/`)
1. `202612190001_initial_schema.sql` — 18 tables normalisées UUID (`profiles`, `studio_members`, `team_invitations`, `clients`, `client_internal_notes`, `client_users`, `client_invitations`, `packages`, `bookings`, `events`, `event_assignments`, `albums`, `media`, `favorites`, `payments`, `notifications`, `audit_logs`, `studio_settings`), index, contraintes et triggers d'intégrité.
2. `202612190002_rls_and_security_functions.sql` — Fonctions `SECURITY DEFINER` à `search_path` figé (`public, pg_temp`), Row Level Security activé sur toutes les tables, protection anti-escalade de privilèges et RPC financières client (`get_my_client_payments`, `get_event_payment_summary`) sans exposition des notes internes.
3. `202612190003_seed_default_packages.sql` — Initialisation idempotente de `studio_settings` et des 3 formules de départ dans `packages`.

## Tests de sécurité (`supabase/tests/`)
- `rls_security_tests.sql` — Suite transactionnelle (`BEGIN ... ROLLBACK`) validant l'isolation inter-couples, le masquage des albums `draft`, le blocage d'auto-association `client_users`, le partage de favoris entre partenaires, l'isolement du photographe aux événements assignés, la protection du rôle `owner`, l'impossibilité de supprimer un paiement et les droits anonymes limités aux formules actives.

## Edge Functions (`supabase/functions/`)
- `accept-invitation/` — Inspection masquée et acceptation sécurisée des invitations clients et équipe.
- `invite-client/` — Génération de jeton haché SHA-256 et envoi email Resend pour les dossiers couple.
- `invite-team/` — Invitation contrôlée d'un membre de l'équipe (`owner` / `admin`).
- `create-booking/` — Réception publique des réservations (honeypot, Turnstile optionnel, limitation anti-spam, statut forcé `pending`).
- `send-notification/` — Notification applicative + email optionnel avec vérification stricte du retour Resend.
- *(À venir en Phase 6)* `create-upload/`, `complete-upload/`, `get-media-url/`, `publish-album/`.
