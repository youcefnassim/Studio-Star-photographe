# Guide de Déploiement Production — Studio Photostar

Ce guide décrit la mise en production complète sur **Octenium Enterprise** (frontend statique), **Supabase** (base PostgreSQL, Auth, Edge Functions) et **Cloudflare R2** (stockage privé des médias).

---

## 1. Déploiement Backend Supabase

### 1.1 Créer et lier le projet
- En développement : Supabase **Free**.
- En production recommandée : Supabase **Pro** (sauvegardes quotidiennes automatiques, pas de mise en pause après inactivité, quotas supérieurs).

```bash
supabase login
supabase link --project-ref <VOTRE_PROJECT_REF>
```

### 1.2 Appliquer les migrations SQL
```bash
supabase db push
```
Exécute les 4 migrations dans l'ordre (`0001_initial_schema.sql`, `0002_rls_and_security_functions.sql`, `0003_seed_default_packages.sql`, `0004_admin_rpcs.sql`).

### 1.3 Exécuter les tests RLS de sécurité
Ouvrez `supabase/tests/rls_security_tests.sql` dans le **SQL Editor** Supabase (ou via `psql`) et exécutez-le intégralement. Le `ROLLBACK` final garantit qu'aucune donnée de test ne persiste en base.

### 1.4 Configurer l'authentification Supabase
Dans **Authentication → Providers / Settings** :
- Désactiver l'inscription publique libre (**Allow new users to sign up : OFF**).
- Renseigner **Site URL** : `https://votre-domaine.dz`.
- Ajouter **Redirect URLs** : `https://votre-domaine.dz/reset-password` et `https://votre-domaine.dz/login`.
- Configurer le template email de réinitialisation de mot de passe (voir [EMAIL_TEMPLATES.md](./EMAIL_TEMPLATES.md)).

### 1.5 Créer le premier compte Propriétaire (`owner`)
1. Dans **Authentication → Users → Add user**, créez votre compte administrateur avec email confirmé.
2. Dans **SQL Editor**, associez-le au rôle `owner` :
   ```sql
   INSERT INTO public.studio_members (profile_id, role, specialty, is_active)
   SELECT id, 'owner', 'Direction Studio', true
   FROM public.profiles
   WHERE lower(email) = 'votre-email@domaine.dz'
   ON CONFLICT (profile_id) DO UPDATE SET role = 'owner', is_active = true;
   ```

### 1.6 Configurer les secrets & déployer les Edge Functions
```bash
supabase secrets set \
  APP_ORIGIN="https://votre-domaine.dz" \
  R2_ACCOUNT_ID="<ACCOUNT_ID>" \
  R2_ACCESS_KEY_ID="<ACCESS_KEY_ID>" \
  R2_SECRET_ACCESS_KEY="<SECRET_ACCESS_KEY>" \
  R2_BUCKET_NAME="studio-photostar-private" \
  RESEND_API_KEY="<RESEND_API_KEY>" \
  EMAIL_FROM="Studio Photostar <contact@votre-domaine.dz>" \
  TURNSTILE_SECRET_KEY="<OPTIONNEL_CLOUDFLARE_TURNSTILE_SECRET>"

supabase functions deploy accept-invitation
supabase functions deploy invite-client
supabase functions deploy invite-team
supabase functions deploy create-booking
supabase functions deploy send-notification
supabase functions deploy create-upload
supabase functions deploy complete-upload
supabase functions deploy get-media-url
supabase functions deploy publish-album
```

---

## 2. Configuration Cloudflare R2
Suivez intégralement [R2_SETUP.md](./R2_SETUP.md) :
- Bucket **strictement privé** (aucun domaine public `r2.dev`).
- Règle **CORS** autorisant `https://votre-domaine.dz`, méthodes `GET`, `PUT`, `HEAD`, et `ExposeHeaders: ["ETag"]`.
- Règle **Object Lifecycle** pour purger les uploads multipart incomplets après **2 jours**.

---

## 3. Build & Déploiement Frontend sur Octenium Enterprise (cPanel)

### 3.1 Préparer `.env.production` (aucun secret !)
```bash
VITE_SUPABASE_URL=https://<PROJECT_REF>.supabase.co
VITE_SUPABASE_ANON_KEY=<ANON_KEY>
VITE_APP_URL=https://votre-domaine.dz
VITE_APP_NAME=Studio Photostar
VITE_TURNSTILE_SITE_KEY=<OPTIONNEL_SITE_KEY>
```

### 3.2 Vérifier & Compiler
```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

### 3.3 Mettre en ligne dans cPanel (`public_html/`)
1. Transférez tout le **contenu** du dossier `dist/` (y compris le fichier caché `.htaccess` et `robots.txt`) vers `public_html/` via le Gestionnaire de fichiers cPanel ou SFTP/FTPS.
2. Vérifiez que **AutoSSL / SSL gratuit** est actif dans cPanel pour forcer HTTPS.
3. **Ne pas** démarrer de processus Node.js dans *Setup Node.js App* : l'hébergement Octenium sert uniquement les fichiers statiques compilés derrière Nginx/Apache.
4. Testez le rechargement direct (F5) sur `/portfolio`, `/booking`, `/login`, `/client/dashboard` et `/admin/dashboard` pour valider la réécriture SPA `.htaccess`.

---

## 4. Domaine personnalisé & En-têtes de sécurité
- **DNS domaine** : enregistrement `A` / `CNAME` pointant vers l'IP Octenium Enterprise.
- **Email délivrabilité (Resend)** : configurez les enregistrements **SPF**, **DKIM** et **DMARC** du domaine expéditeur dans la zone DNS cPanel/Cloudflare.
- **Durcissement HTTP optionnel (CSP dans `.htaccess`)** : si vous activez une `Content-Security-Policy`, autorisez explicitement :
  - `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.r2.cloudflarestorage.com https://challenges.cloudflare.com;`
  - `img-src 'self' data: blob: https://*.r2.cloudflarestorage.com;`
  - `media-src 'self' blob: https://*.r2.cloudflarestorage.com;`
  - `font-src 'self' https://fonts.gstatic.com;`
  - `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;`
  - `script-src 'self' https://challenges.cloudflare.com;`

