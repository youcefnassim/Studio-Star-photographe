# Checklist QA, Sécurité & Pré-Production — Studio Photostar

## A. Tests automatisés locaux (Validés)
- [x] `npm run typecheck` (`tsc -b`)
- [x] `npm run lint` (`eslint .`)
- [x] `npm run test` (`vitest run` — RBAC, Zod schemas, MIME/taille R2, login throttle, formatage/statuts)
- [x] `npm run build` (code-splitting `React.lazy` + `dist/.htaccess` + `dist/robots.txt`)

## B. Tests à exécuter sur votre environnement staging/production
### 1. Sécurité & Base de données (RLS)
- [ ] Exécuter `supabase/tests/rls_security_tests.sql` et vérifier l'absence de toute exception `ÉCHEC RLS`.
- [ ] Vérifier qu'aucune clé secrète (`service_role`, `R2_SECRET_ACCESS_KEY`, `RESEND_API_KEY`) n'est présente dans `dist/`.
- [ ] Vérifier que l'inscription publique libre Supabase Auth est désactivée (`enable_signup = false`).
- [ ] Vérifier que le bucket R2 refuse tout accès HTTP anonyme sans signature (`403`).

### 2. Tests multi-utilisateurs & multi-couples
- [ ] Créer Couple A (2 partenaires séparés via `invite-client`) et Couple B.
- [ ] Vérifier que les 2 partenaires de Couple A voient le même dossier, les mêmes albums `published` et les favoris partagés.
- [ ] Vérifier que Couple A ne peut accéder ni à un album `draft`, ni à un média de Couple B, ni à `payments.internal_notes`.
- [ ] Vérifier qu'un `photographer` / `editor` ne voit que ses événements assignés et ne peut ni publier un album ni lire les paiements.
- [ ] Vérifier qu'un `admin` ne peut ni promouvoir un `owner` ni modifier `/admin/settings`.

### 3. Tests fonctionnels de bout en bout
- [ ] Site public : Home, filtres Portfolio `/portfolio/:category`, Lightbox clavier, Packages, formulaire `/booking` (rejet date passée, honeypot, soumission `pending`).
- [ ] Conversion réservation → événement avec prix convenu figé ; vérifier qu'une hausse ultérieure du tarif package ne modifie pas l'événement existant.
- [ ] Upload R2 : 1 photo (< 25 Mo, simple PUT), 1 vidéo (> 25 Mo, multipart), annulation en cours, relance après erreur.
- [ ] Publication contrôlée : impossible de publier un album vide ; notification + email déclenchés à la publication.
- [ ] Espace client : lecture vidéo signée, zoom/plein écran lightbox, favoris partagés, téléchargement individuel et `.zip` respectant `allow_download` / `allow_zip_download`.
- [ ] Paiements manuels : encaissement CCP/Espèces/Virement, calcul solde restant, remboursement/annulation traçable (sans suppression).

### 4. Responsive & Performance
- [ ] Tester à `390px` (mobile), `768px` (tablette) et `1440px` (desktop) : header/sidebar mobile, tableaux scrollables, formulaires, lightbox tactile.
- [ ] Vérifier un score Lighthouse satisfaisant sur `/` et le temps de chargement des miniatures WebP dans un album de 50+ photos.
- [ ] Vérifier les URLs directes (rechargement F5) après déploiement sur Octenium Enterprise (`.htaccess`).

