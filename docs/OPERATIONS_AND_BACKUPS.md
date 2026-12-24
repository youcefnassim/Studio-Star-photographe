# Monitoring, Sauvegardes & Restauration — Studio Photostar

## 1. Monitoring en production
- **Disponibilité frontend** : configurez un moniteur HTTP externe (UptimeRobot, Better Stack ou Cloudflare Health Checks) sur `https://votre-domaine.dz` (alerte email/Telegram en cas d'indisponibilité > 2 min).
- **Supabase Logs & Edge Functions** : consultez régulièrement :
  - **Logs → Edge Functions** (erreurs `500`, échecs R2 ou Resend, rejets anti-spam `429`).
  - **Logs → Auth** (tentatives de connexion anormales ou répétées).
  - **Database → Advisors** (vérification de l'absence de tables sans RLS ou d'index manquants).
- **Journal interne d'audit** : surveillez `/admin/audit-logs` (réservé `owner`/`admin`) pour tracer les invitations, publications d'albums, modifications de rôles et transactions de paiements.
- **Quotas & coûts** : suivez les alertes de stockage et bande passante dans **Cloudflare R2** (classe A/B operations) et **Supabase** (taille DB, Edge Function invocations).

## 2. Stratégie de sauvegardes indépendantes

### A. Base de données PostgreSQL (Supabase)
- **Production (Supabase Pro)** : sauvegardes quotidiennes automatiques + Point-in-Time Recovery (PITR) si activé.
- **Export indépendant recommandé (mensuel ou hebdomadaire)** :
  ```bash
  pg_dump "$DATABASE_URL" --format=custom --no-owner --no-acl -f "photostar_$(date +%F).dump"
  ```
  Conservez l'archive chiffrée hors-site (disque chiffré du studio ou second cloud).

### B. Médias originaux Cloudflare R2
Les originaux de mariage sont irremplaçables. R2 assure la durabilité de son stockage, mais ne remplace pas une sauvegarde indépendante :
- **Copie locale / NAS du studio** : conservez les fichiers RAW/JPEG/MP4 maîtres avant et après livraison.
- **Réplication froide S3 (via `rclone` ou second fournisseur type Backblaze B2)** :
  ```bash
  rclone sync r2:studio-photostar-private/events/ backup:photostar-archive/events/ \
    --include "**/original.*" --transfers 4
  ```
- **Règle de cycle de vie R2** : purge automatique des multipart uploads incomplets après 2 jours (aucun orphelin facturé).

## 3. Protocole de test de restauration (trimestriel)
Une sauvegarde non testée ne doit pas être considérée comme fiable :
1. **Test base de données** : restaurez le dernier `.dump` dans une base PostgreSQL de staging (`pg_restore`) et vérifiez le nombre de lignes sur `clients`, `events`, `albums`, `media`, `payments`, puis rejouez `supabase/tests/rls_security_tests.sql`.
2. **Test média R2** : téléchargez aléatoirement 3 fichiers originaux depuis la sauvegarde froide et vérifiez leur intégrité visuelle / checksum.
3. **Test parcours critique** : vérifiez la connexion d'un compte couple test et l'ouverture d'un album publié via URL signée temporaire.

