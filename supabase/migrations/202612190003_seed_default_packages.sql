-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 0003 : DONNÉES INITIALES DE CONFIGURATION
-- Description : Paramètres globaux studio et formules publiques de démarrage.
-- ============================================================================

INSERT INTO public.studio_settings (
  id,
  studio_name,
  contact_email,
  contact_phone,
  city,
  currency_code,
  signed_url_ttl_seconds,
  allow_client_zip_default
)
VALUES (
  true,
  'Studio Photostar',
  'contact@studiophotostar.dz',
  '+213 550 00 00 00',
  'Alger',
  'DZD',
  900,
  false
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.packages (
  slug,
  name,
  description,
  indicative_price,
  duration_hours,
  estimated_photos,
  includes_video,
  features,
  is_active,
  sort_order
)
VALUES
  (
    'essentiel-mariage',
    'Collection Essentielle',
    'Couverture photographique raffinée de votre cérémonie et réception jusqu’à 8 heures de présence.',
    95000.00,
    8,
    450,
    false,
    ARRAY[
      '1 photographe senior dédié',
      'Retouche éditoriale complète',
      'Galerie privée couple sécurisée (12 mois)',
      'Sélection de favoris partagée à deux'
    ],
    true,
    1
  ),
  (
    'signature-photo-film',
    'Collection Signature Photo & Film',
    'L’alliance harmonieuse du reportage photo et du film cinématographique sur l’ensemble de votre journée.',
    185000.00,
    12,
    750,
    true,
    ARRAY[
      'Photographe principal + vidéaste cinéma',
      'Teaser 3 min + Film narratif 4K',
      'Galerie privée & streaming vidéo chiffré',
      'Téléchargement HD & originaux inclus'
    ],
    true,
    2
  ),
  (
    'prestige-multi-jours',
    'Collection Prestige Sur-Mesure',
    'Accompagnement complet incluant séance engagement, préparatifs étendus et couverture multi-équipes.',
    290000.00,
    18,
    1200,
    true,
    ARRAY[
      'Séance engagement offerte avant le mariage',
      'Équipe complète (2 photographes + 2 vidéastes)',
      'Livraison prioritaire d’un aperçu sous 72 h',
      'Archivage privé longue durée sur R2'
    ],
    true,
    3
  )
ON CONFLICT (slug) DO NOTHING;

