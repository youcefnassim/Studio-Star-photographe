import coupleEditorialImg from '@/assets/showcase/couple-editorial.jpg';
import engagementSunsetImg from '@/assets/showcase/engagement-sunset.jpg';
import eventGalaImg from '@/assets/showcase/event-gala.jpg';
import heroWeddingImg from '@/assets/showcase/hero-wedding.jpg';
import portraitBridalImg from '@/assets/showcase/portrait-bridal.jpg';
import studioAtelierImg from '@/assets/showcase/studio-atelier.jpg';
import weddingCeremonyImg from '@/assets/showcase/wedding-ceremony.jpg';
import weddingVeilImg from '@/assets/showcase/wedding-veil.jpg';
import type {
  PortfolioCategoryMeta,
  PortfolioItem,
  PublicPackageItem,
  StudioServiceItem,
  TestimonialItem,
} from '@/features/public/types/public.types';

export const PUBLIC_HERO_IMAGE = heroWeddingImg;
export const PUBLIC_STUDIO_IMAGE = studioAtelierImg;

export const PORTFOLIO_CATEGORIES: PortfolioCategoryMeta[] = [
  {
    slug: 'mariages',
    label: 'Mariages',
    description:
      'Reportages complets, préparatifs, cérémonies et réceptions capturés avec une lumière cinématographique.',
  },
  {
    slug: 'engagement',
    label: 'Engagement',
    description:
      'Séances intimistes au coucher du soleil pour célébrer vos fiançailles avant le grand jour.',
  },
  {
    slug: 'couple',
    label: 'Couple',
    description:
      'Éditoriaux architecturaux et promenades poétiques à deux, pensés comme des tirages d’art.',
  },
  {
    slug: 'portraits',
    label: 'Portraits',
    description:
      'Portraits intemporels en lumière naturelle révélant élégance, gestes et textures.',
  },
  {
    slug: 'evenements',
    label: 'Événements',
    description:
      'Galas privés, dîners d’exception et célébrations familiales documentés avec discrétion.',
  },
];

/**
 * Photographies exclusivement autorisées pour la vitrine publique.
 * Les albums privés des couples sont isolés sur le bucket privé R2.
 */
export const PUBLIC_PORTFOLIO_ITEMS: PortfolioItem[] = [
  {
    id: 'pub-mariage-colonnades',
    title: 'Sous les colonnades dorées',
    category: 'mariages',
    categoryLabel: 'Mariages',
    location: 'Alger — Villa Historique',
    year: '2026',
    imageUrl: heroWeddingImg,
    alt: 'Mariés marchant main dans la main sous des colonnades baignées de lumière dorée',
    aspect: 'landscape',
    featured: true,
  },
  {
    id: 'pub-mariage-oliviers',
    title: 'Soirée sous les oliviers',
    category: 'mariages',
    categoryLabel: 'Mariages',
    location: 'Tipaza',
    year: '2026',
    imageUrl: weddingCeremonyImg,
    alt: 'Étreinte des mariés en soirée sous les guirlandes lumineuses et oliviers',
    aspect: 'portrait',
    featured: true,
  },
  {
    id: 'pub-engagement-falaises',
    title: 'Crépuscule sur la côte',
    category: 'engagement',
    categoryLabel: 'Engagement',
    location: 'Cap Ténès',
    year: '2026',
    imageUrl: engagementSunsetImg,
    alt: 'Couple en séance engagement face à la Méditerranée au coucher du soleil',
    aspect: 'portrait',
    featured: true,
  },
  {
    id: 'pub-couple-cour',
    title: 'Architecture & Lin',
    category: 'couple',
    categoryLabel: 'Couple',
    location: 'Oran',
    year: '2026',
    imageUrl: coupleEditorialImg,
    alt: 'Portrait éditorial de couple dans une cour architecturale en pierre claire',
    aspect: 'landscape',
    featured: true,
  },
  {
    id: 'pub-portrait-lumiere',
    title: 'Voile de matin',
    category: 'portraits',
    categoryLabel: 'Portraits',
    location: 'Alger Centre',
    year: '2026',
    imageUrl: portraitBridalImg,
    alt: 'Portrait de mariée devant une haute fenêtre baignée d’une lumière douce',
    aspect: 'portrait',
    featured: true,
  },
  {
    id: 'pub-evenement-gala',
    title: 'Table aux chandelles',
    category: 'evenements',
    categoryLabel: 'Événements',
    location: 'Constantine',
    year: '2026',
    imageUrl: eventGalaImg,
    alt: 'Table de réception de gala ornée de bougies, cristal et roses blanches',
    aspect: 'landscape',
    featured: true,
  },
  {
    id: 'pub-mariage-alliances',
    title: 'Promesse en soie et or',
    category: 'mariages',
    categoryLabel: 'Mariages',
    location: 'Tlemcen',
    year: '2026',
    imageUrl: weddingVeilImg,
    alt: 'Détail des mains des mariés et alliances sur soie ivoire avec bouquet blanc',
    aspect: 'portrait',
  },
  {
    id: 'pub-portrait-atelier',
    title: 'Regard d’atelier',
    category: 'portraits',
    categoryLabel: 'Portraits',
    location: 'Studio Photostar',
    year: '2026',
    imageUrl: studioAtelierImg,
    alt: 'Photographe dans l’atelier minimaliste baigné de lumière naturelle',
    aspect: 'landscape',
  },
];

export const STUDIO_SERVICES: StudioServiceItem[] = [
  {
    id: 'srv-wedding-photo',
    slug: 'Wedding Photography',
    title: 'Wedding Photography',
    subtitle: 'Reportage éditorial & intemporel',
    description:
      'Une couverture discrète et artistique des préparatifs jusqu’à l’ouverture de bal, pensée pour traverser les décennies avec la justesse du moyen format.',
    deliverables: [
      'Préparatifs, cérémonies & réception',
      'Retouche colorimétrique signature',
      'Galerie privée sécurisée avec favoris',
    ],
    highlight: 'Signature du studio',
  },
  {
    id: 'srv-wedding-film',
    slug: 'Wedding Film',
    title: 'Wedding Film',
    subtitle: 'Cinématographie narrative 4K',
    description:
      'Des films montés comme de véritables courts-métrages émotionnels, mêlant prise de son soignée, mouvements fluides et étalonnage cinéma.',
    deliverables: [
      'Teaser cinématographique (2–3 min)',
      'Film long métrage narratif (12–20 min)',
      'Streaming privé haute définition',
    ],
  },
  {
    id: 'srv-photo-video',
    slug: 'Photo + Video',
    title: 'Photo + Video',
    subtitle: 'Direction artistique unifiée',
    description:
      'Une équipe coordonnée de photographes et réalisateurs travaillant à l’unisson pour une cohérence esthétique parfaite entre vos images fixes et votre film.',
    deliverables: [
      'Photographe principal + vidéaste dédié',
      'Harmonisation des teintes photo & vidéo',
      'Espace couple unifié photos & films',
    ],
    highlight: 'Le plus demandé',
  },
  {
    id: 'srv-engagement',
    slug: 'Engagement Session',
    title: 'Engagement Session',
    subtitle: 'Séance fiançailles & complicité',
    description:
      'Une parenthèse avant le mariage pour apprivoiser l’objectif en douceur, dans un lieu qui vous ressemble à l’heure dorée.',
    deliverables: [
      '2 heures de prise de vue en extérieur',
      'Conseils tenues & repérage lumière',
      'Galerie privée sous 7 jours',
    ],
  },
  {
    id: 'srv-event',
    slug: 'Event Photography',
    title: 'Event Photography',
    subtitle: 'Événements privés & réceptions',
    description:
      'Fiançailles, dîners de famille, galas ou lancements exclusifs documentés avec élégance, réactivité et respect absolu de la confidentialité.',
    deliverables: [
      'Couverture sur mesure à la demi-journée ou soirée',
      'Livraison rapide d’une sélection presse/famille',
      'Accès restreint aux invités autorisés',
    ],
  },
  {
    id: 'srv-custom',
    slug: 'Custom Package',
    title: 'Custom Package',
    subtitle: 'Prestation multi-jours & destination',
    description:
      'Mariages sur plusieurs journées, cérémonies traditionnelles étendues ou déplacements hors wilaya et à l’étranger : nous composons l’équipe idéale.',
    deliverables: [
      'Équipe modulable (2 à 5 intervenants)',
      'Couverture multi-lieux & multi-jours',
      'Devis contractuel dédié & figé',
    ],
  },
];

export const BOOKING_PROCESS_STEPS = [
  {
    step: '01',
    title: 'Demande en ligne',
    description:
      'Partagez votre date, votre lieu et vos envies via notre formulaire de réservation. Votre demande est enregistrée avec statut d’attente.',
  },
  {
    step: '02',
    title: 'Rencontre & Sur-mesure',
    description:
      'Notre équipe vérifie nos disponibilités, échange avec vous et fige une formule et un tarif contractuel adaptés à votre journée.',
  },
  {
    step: '03',
    title: 'Reportage & Création',
    description:
      'Nos photographes et monteurs assignés orchestrent la prise de vue puis le tri, l’étalonnage et le montage au sein du studio.',
  },
  {
    step: '04',
    title: 'Livraison Privée Sécurisée',
    description:
      'Chaque partenaire reçoit une invitation personnelle vers votre espace couple privé pour découvrir albums, vidéos et sélectionner vos favoris.',
  },
];

export const PUBLIC_TESTIMONIALS: TestimonialItem[] = [
  {
    id: 'test-1',
    coupleName: 'Amine & Sarah',
    eventLabel: 'Mariage Photo + Vidéo',
    location: 'Alger',
    quote:
      'Chaque image respire la justesse et la sérénité. Découvrir nos albums dans notre espace privé à deux, en sélectionnant nos favoris chacun de notre côté, a prolongé la magie du mariage.',
  },
  {
    id: 'test-2',
    coupleName: 'Yasmine & Karim',
    eventLabel: 'Mariage & Engagement',
    location: 'Tipaza',
    quote:
      'Une équipe d’une discrétion remarquable. Aucune pose forcée, une lumière magnifique et un film que nos familles regardent encore avec la même émotion.',
  },
  {
    id: 'test-3',
    coupleName: 'Lina & Mehdi',
    eventLabel: 'Prestation Sur-Mesure',
    location: 'Oran',
    quote:
      'De la première rencontre jusqu’à la livraison des originaux en haute définition, tout a été clair, organisé et d’un niveau d’exigence rare.',
  },
];

export const STUDIO_CONTACT_INFO = {
  email: 'contact@studiophotostar.dz',
  phoneDisplay: '+213 550 00 00 00',
  phoneHref: 'tel:+213550000000',
  address: 'Hydra, Alger — Algérie (déplacements nationaux & internationaux)',
  hours: 'Sur rendez-vous · Dimanche – Jeudi, 09h30 – 18h30',
  instagramHandle: '@studiophotostar',
  instagramUrl: 'https://instagram.com',
  youtubeUrl: 'https://youtube.com',
};

/**
 * Jeu indicatif affiché uniquement tant que la table PostgreSQL `packages`
 * n'est pas encore déployée (avant la Phase 4).
 */
export const FALLBACK_PUBLIC_PACKAGES: PublicPackageItem[] = [
  {
    id: 'preview-essentiel',
    slug: 'essentiel-mariage',
    name: 'Collection Essentielle',
    description:
      'Couverture photographique raffinée de votre cérémonie et réception jusqu’à 8 heures de présence.',
    indicative_price: 95000,
    duration_hours: 8,
    estimated_photos: 450,
    includes_video: false,
    features: [
      '1 photographe senior dédié',
      'Retouche éditoriale complète',
      'Galerie privée couple sécurisée (12 mois)',
      'Sélection de favoris partagée à deux',
    ],
    sort_order: 1,
  },
  {
    id: 'preview-signature',
    slug: 'signature-photo-film',
    name: 'Collection Signature Photo & Film',
    description:
      'L’alliance harmonieuse du reportage photo et du film cinématographique sur l’ensemble de votre journée.',
    indicative_price: 185000,
    duration_hours: 12,
    estimated_photos: 750,
    includes_video: true,
    features: [
      'Photographe principal + vidéaste cinéma',
      'Teaser 3 min + Film narratif 4K',
      'Galerie privée & streaming vidéo chiffré',
      'Téléchargement HD & originaux inclus',
    ],
    sort_order: 2,
  },
  {
    id: 'preview-prestige',
    slug: 'prestige-multi-jours',
    name: 'Collection Prestige Sur-Mesure',
    description:
      'Accompagnement complet incluant séance engagement, préparatifs étendus et couverture multi-équipes.',
    indicative_price: 290000,
    duration_hours: 18,
    estimated_photos: 1200,
    includes_video: true,
    features: [
      'Séance engagement offerte avant le mariage',
      'Équipe complète (2 photographes + 2 vidéastes)',
      'Livraison prioritaire d’un aperçu sous 72 h',
      'Archivage privé longue durée sur R2',
    ],
    sort_order: 3,
  },
];

