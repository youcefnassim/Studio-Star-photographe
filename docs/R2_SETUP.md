# Configuration Cloudflare R2 — Studio Photostar

## 1. Création du Bucket Privé
- Créez un bucket privé dans Cloudflare R2 (ex. `studio-photostar-private`).
- **Ne pas** activer de domaine public (`r2.dev` ou Custom Public Domain) sur ce bucket : tous les accès passent par des URLs signées temporaires émises par l'Edge Function `get-media-url`.

## 2. Configuration CORS obligatoire sur le Bucket R2
Pour permettre les transferts directs navigateur ↔ R2 (simple PUT et multipart upload avec lecture du header `ETag`), configurez la politique CORS du bucket R2 :

```json
[
  {
    "AllowedOrigins": [
      "http://localhost:5173",
      "https://votre-domaine-production.dz"
    ],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["content-type", "x-amz-*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

## 3. Règle de Cycle de Vie (Nettoyage des uploads interrompus)
Dans **R2 → Settings → Object Lifecycle Rules**, ajoutez une règle :
- **Abort incomplete multipart uploads** après **2 jours** (purge automatique des fragments orphelins en cas de coupure réseau brutale).

## 4. Clés API R2 (Stockées uniquement dans Supabase Secrets)
Créez un jeton API R2 avec permission **Object Read & Write** restreinte uniquement au bucket `studio-photostar-private`, puis configurez les secrets Supabase :

```bash
supabase secrets set R2_ACCOUNT_ID="votre_account_id"
supabase secrets set R2_ACCESS_KEY_ID="votre_access_key_id"
supabase secrets set R2_SECRET_ACCESS_KEY="votre_secret_access_key"
supabase secrets set R2_BUCKET_NAME="studio-photostar-private"
```

## 5. Stratégie Vidéo & Sauvegardes
- R2 ne réalise pas de transcodage vidéo automatique : les vidéos MP4/WebM encodées H.264/AAC avec `faststart` se lisent directement via Range requests sur URL signée.
- Configurez une réplication/sauvegarde froide périodique des originaux (`events/*/original.*`) vers un second compartiment ou support local du studio.

