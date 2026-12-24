# Studio Photostar

Plateforme complète de gestion de studio photographique et de livraison privée de photos/vidéos, articulée autour de trois espaces sécurisés :

1. **Site public éditorial** (`/`, `/portfolio`, `/portfolio/:category`, `/about`, `/services`, `/packages`, `/contact`, `/booking`).
2. **Espace privé client / couple** (`/client/*` — albums publiés, lightbox plein écran, lecture vidéo signée, téléchargement individuel/`.zip` conditionnel, favoris partagés entre partenaires, paiements sans notes internes, notifications).
3. **Console d'administration & équipe** (`/admin/*` — KPIs, réservations & conversion atomique en événements, dossiers couples & invitations, affectation d'équipe multi-rôles, catalogue packages, upload multipart Cloudflare R2, paiements manuels traçables, paramètres `owner`, journaux d'audit).

## Stack Technique
- **Frontend** : React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, Framer Motion, React Hook Form, Zod, TanStack Query, Lucide React, `fflate`.
- **Backend & Sécurité** : Supabase (PostgreSQL, Row Level Security, Auth PKCE sans inscription libre, Edge Functions Deno).
- **Stockage Médias** : Cloudflare R2 (bucket privé, clés serveur, URLs signées AWS SigV4 éphémères, upload multipart > 25 Mo).
- **Hébergement** : Octenium Enterprise (build statique `dist/` + `.htaccess` SPA).

## Démarrage Rapide

```bash
npm install
copy .env.example .env.local
# Renseignez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans .env.local
npm run dev
```

## Scripts Disponibles
- `npm run dev` : serveur de développement Vite (`http://localhost:5173`).
- `npm run typecheck` : vérification stricte TypeScript (`tsc -b`).
- `npm run lint` : vérification ESLint.
- `npm run test` : suite de tests automatisés Vitest (`src/__tests__/`).
- `npm run build` : compilation de production dans `dist/` (`tsc -b && vite build`).
- `npm run preview` : prévisualisation locale du build `dist/`.

## Documentation
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Architecture 3 tiers et compatibilité Octenium Enterprise.
- [docs/R2_SETUP.md](./docs/R2_SETUP.md) — Configuration bucket privé Cloudflare R2, CORS et cycle de vie.
- [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) — Mise en production Supabase, R2, Octenium et domaine personnalisé.
- [docs/EMAIL_TEMPLATES.md](./docs/EMAIL_TEMPLATES.md) — Emails transactionnels Resend/SMTP et template reset password.
- [docs/OPERATIONS_AND_BACKUPS.md](./docs/OPERATIONS_AND_BACKUPS.md) — Monitoring, sauvegardes indépendantes et protocole de restauration.
- [docs/SECURITY_AND_QA_CHECKLIST.md](./docs/SECURITY_AND_QA_CHECKLIST.md) — Checklist sécurité, multi-utilisateurs et pré-production.
- [supabase/README.md](./supabase/README.md) — Migrations SQL, tests RLS et Edge Functions.

