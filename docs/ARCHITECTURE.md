# Architecture Technique — Studio Photostar (Phase 1)

Ce document décrit les choix structurants arrêtés avant le développement des modules métier.

## 1. Architecture globale (3 tiers découplés)
- **Frontend SPA (Octenium Enterprise cPanel)** : Application React + TypeScript + Vite compilée en fichiers statiques (`dist/`) avec réécriture SPA (`.htaccess`). Aucune clé secrète ni traitement média lourd côté Octenium.
- **Backend & Sécurité (Supabase)** : PostgreSQL + RLS sur les 15 tables métier, Supabase Auth (PKCE, sans inscription publique libre) et Supabase Edge Functions (Deno) pour toutes les opérations privilégiées.
- **Stockage Médias (Cloudflare R2)** : Bucket privé dédié aux originaux, aperçus, miniatures et vidéos. Transferts directs navigateur ↔ R2 via URLs signées éphémères émises par les Edge Functions.

## 2. Compatibilité Octenium Enterprise (cPanel mutualisé)
L'offre Octenium Enterprise (18 900 DA/an) repose sur un environnement cPanel mutualisé CloudLinux (Nginx + Apache/Passenger). Bien que cPanel propose un sélecteur « Setup Node.js App », un hébergement mutualisé impose des limites LVE (CPU/RAM/Entry Processes), des coupures de processus inactifs par Passenger et des timeouts HTTP courts :
- **Inadapté** pour un serveur API Node.js persistant, des files d'attente de transcodage FFmpeg ou un relais proxy de fichiers vidéo lourds.
- **Optimal** pour servir un build statique Vite (`dist/`) derrière Nginx/SSL avec `.htaccess`, tandis que Supabase Edge Functions gère l'orchestration serverless et Cloudflare R2 absorbe 100 % du stockage et de la bande passante médias.

## 3. Stratégie de sécurité
- **Aucun secret dans `VITE_*`** : Seules `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_APP_URL`, `VITE_APP_NAME` et `VITE_TURNSTILE_SITE_KEY` sont publiques.
- **Contrôle d'accès réel en base** : Les guards React et la matrice `src/lib/permissions/roles.ts` assurent uniquement le confort UI ; la sécurité réelle est garantie par PostgreSQL RLS et les Edge Functions.

