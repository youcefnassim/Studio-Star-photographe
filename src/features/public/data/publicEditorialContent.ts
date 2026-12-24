import coupleEditorialImg from '@/assets/showcase/couple-editorial.jpg';
import engagementSunsetImg from '@/assets/showcase/engagement-sunset.jpg';
import eventGalaImg from '@/assets/showcase/event-gala.jpg';
import heroWeddingImg from '@/assets/showcase/hero-wedding.jpg';
import portraitBridalImg from '@/assets/showcase/portrait-bridal.jpg';
import studioAtelierImg from '@/assets/showcase/studio-atelier.jpg';
import weddingCeremonyImg from '@/assets/showcase/wedding-ceremony.jpg';
import weddingVeilImg from '@/assets/showcase/wedding-veil.jpg';
import type { SupportedLocale } from '@/i18n/types';
import type {
  PortfolioCategoryMeta,
  PortfolioCategorySlug,
  PortfolioItem,
  PublicPackageItem,
  StudioServiceItem,
  TestimonialItem,
} from '@/features/public/types/public.types';

export const PUBLIC_HERO_IMAGE = heroWeddingImg;
export const PUBLIC_STUDIO_IMAGE = studioAtelierImg;

type LocalizedText = Record<SupportedLocale, string>;

const CATEGORY_COPY: Array<{
  slug: PortfolioCategorySlug;
  label: LocalizedText;
  description: LocalizedText;
}> = [
    {
      slug: 'mariages',
      label: { fr: 'Mariages', en: 'Weddings', ar: 'الأعراس' },
      description: {
        fr: 'Reportages complets, préparatifs, cérémonies et réceptions capturés avec une lumière cinématographique.',
        en: 'Full wedding stories, preparations, ceremonies, and receptions captured with cinematic light.',
        ar: 'تغطية شاملة للأعراس والتحضيرات والحفلات بعدسة وإضاءة سينمائية راقية.',
      },
    },
    {
      slug: 'engagement',
      label: { fr: 'Engagement', en: 'Engagement', ar: 'الخطوبة' },
      description: {
        fr: 'Séances intimistes au coucher du soleil pour célébrer vos fiançailles avant le grand jour.',
        en: 'Intimate golden-hour sessions celebrating your engagement before the big day.',
        ar: 'جلسات رومانسية عند الغروب لتوثيق لحظات الخطوبة قبل اليوم الكبير.',
      },
    },
    {
      slug: 'couple',
      label: { fr: 'Couple', en: 'Couple', ar: 'الثنائيات' },
      description: {
        fr: 'Éditoriaux architecturaux et promenades poétiques à deux, pensés comme des tirages d’art.',
        en: 'Architectural editorials and poetic walks designed like timeless fine-art prints.',
        ar: 'جلسات تحريرية معمارية ونزهات شاعرية مصمّمة كلوحات فنية خالدة.',
      },
    },
    {
      slug: 'portraits',
      label: { fr: 'Portraits', en: 'Portraits', ar: 'البورتريه' },
      description: {
        fr: 'Portraits intemporels en lumière naturelle révélant élégance, gestes et textures.',
        en: 'Timeless natural-light portraits celebrating grace, gesture, and fine texture.',
        ar: 'صور بورتريه خالدة بالضوء الطبيعي تُبرز الأناقة والتفاصيل الراقية.',
      },
    },
    {
      slug: 'evenements',
      label: { fr: 'Événements', en: 'Events', ar: 'المناسبات' },
      description: {
        fr: 'Galas privés, dîners d’exception et célébrations familiales documentés avec discrétion.',
        en: 'Private galas, refined dinners, and family celebrations documented discreetly.',
        ar: 'حفلات خاصة ومآدب راقية ومناسبات عائلية موثّقة بأسلوب هادئ وأنيق.',
      },
    },
  ];

export function getLocalizedPortfolioCategories(
  locale: SupportedLocale,
): PortfolioCategoryMeta[] {
  return CATEGORY_COPY.map((c) => ({
    slug: c.slug,
    label: c.label[locale],
    description: c.description[locale],
  }));
}

export const PORTFOLIO_CATEGORIES: PortfolioCategoryMeta[] =
  getLocalizedPortfolioCategories('fr');

const PORTFOLIO_DATA: Array<{
  id: string;
  category: PortfolioCategorySlug;
  title: LocalizedText;
  location: LocalizedText;
  year: string;
  imageUrl: string;
  alt: LocalizedText;
  aspect: 'portrait' | 'landscape';
  featured?: boolean;
}> = [
    {
      id: 'pub-mariage-colonnades',
      category: 'mariages',
      title: {
        fr: 'Sous les colonnades dorées',
        en: 'Beneath the golden colonnades',
        ar: 'تحت الأقواس الذهبية',
      },
      location: {
        fr: 'Alger — Villa Historique',
        en: 'Algiers — Historic Villa',
        ar: 'الجزائر — فيلا تاريخية',
      },
      year: '2026',
      imageUrl: heroWeddingImg,
      alt: {
        fr: 'Mariés marchant main dans la main sous des colonnades baignées de lumière dorée',
        en: 'Bride and groom walking hand in hand beneath sunlit limestone colonnades',
        ar: 'العروسان يسيران معاً تحت أقواس مضاءة بأشعة الغروب الذهبية',
      },
      aspect: 'landscape',
      featured: true,
    },
    {
      id: 'pub-mariage-oliviers',
      category: 'mariages',
      title: {
        fr: 'Soirée sous les oliviers',
        en: 'Evening beneath the olive trees',
        ar: 'أمسية تحت أشجار الزيتون',
      },
      location: { fr: 'Tipaza', en: 'Tipaza', ar: 'تيبازة' },
      year: '2026',
      imageUrl: weddingCeremonyImg,
      alt: {
        fr: 'Étreinte des mariés en soirée sous les guirlandes lumineuses et oliviers',
        en: 'Couple embracing under warm string lights and olive trees at night',
        ar: 'لحظة عناق للعروسين في سهرة مضاءة تحت أشجار الزيتون',
      },
      aspect: 'portrait',
      featured: true,
    },
    {
      id: 'pub-engagement-falaises',
      category: 'engagement',
      title: {
        fr: 'Crépuscule sur la côte',
        en: 'Dusk along the coast',
        ar: 'غسق على الساحل',
      },
      location: { fr: 'Cap Ténès', en: 'Cap Ténès', ar: 'تنس' },
      year: '2026',
      imageUrl: engagementSunsetImg,
      alt: {
        fr: 'Couple en séance engagement face à la Méditerranée au coucher du soleil',
        en: 'Engaged couple silhouetted against the Mediterranean sea at dusk',
        ar: 'ثنائي في جلسة خطوبة مقابل البحر الأبيض المتوسط عند الغروب',
      },
      aspect: 'portrait',
      featured: true,
    },
    {
      id: 'pub-couple-cour',
      category: 'couple',
      title: {
        fr: 'Architecture & Lin',
        en: 'Architecture & Linen',
        ar: 'العمارة والكتّان',
      },
      location: { fr: 'Oran', en: 'Oran', ar: 'وهران' },
      year: '2026',
      imageUrl: coupleEditorialImg,
      alt: {
        fr: 'Portrait éditorial de couple dans une cour architecturale en pierre claire',
        en: 'Minimalist editorial couple portrait inside a sunlit limestone courtyard',
        ar: 'بورتريه تحريري لثنائي في فناء معماري من الحجر المضيء',
      },
      aspect: 'landscape',
      featured: true,
    },
    {
      id: 'pub-portrait-lumiere',
      category: 'portraits',
      title: {
        fr: 'Voile de matin',
        en: 'Morning veil',
        ar: 'طرحة الصباح',
      },
      location: { fr: 'Alger Centre', en: 'Central Algiers', ar: 'الجزائر الوسطى' },
      year: '2026',
      imageUrl: portraitBridalImg,
      alt: {
        fr: 'Portrait de mariée devant une haute fenêtre baignée d’une lumière douce',
        en: 'Editorial bridal portrait beside a tall window in soft morning light',
        ar: 'بورتريه عروس بجانب نافذة عالية في ضوء صباحي ناعم',
      },
      aspect: 'portrait',
      featured: true,
    },
    {
      id: 'pub-evenement-gala',
      category: 'evenements',
      title: {
        fr: 'Table aux chandelles',
        en: 'Candlelit reception table',
        ar: 'مائدة على ضوء الشموع',
      },
      location: { fr: 'Constantine', en: 'Constantine', ar: 'قسنطينة' },
      year: '2026',
      imageUrl: eventGalaImg,
      alt: {
        fr: 'Table de réception de gala ornée de bougies, cristal et roses blanches',
        en: 'Luxury evening gala dinner table styled with candles, crystal, and white roses',
        ar: 'مائدة استقبال فاخرة مزينة بالشموع والكريستال والورود البيضاء',
      },
      aspect: 'landscape',
      featured: true,
    },
    {
      id: 'pub-mariage-alliances',
      category: 'mariages',
      title: {
        fr: 'Promesse en soie et or',
        en: 'Promise in silk and gold',
        ar: 'وعد من حرير وذهب',
      },
      location: { fr: 'Tlemcen', en: 'Tlemcen', ar: 'تلمسان' },
      year: '2026',
      imageUrl: weddingVeilImg,
      alt: {
        fr: 'Détail des mains des mariés et alliances sur soie ivoire avec bouquet blanc',
        en: 'Close-up of bride and groom hands with gold rings on ivory silk',
        ar: 'تفصيل أيدي العروسين مع الخواتم الذهبية على الحرير العاجي',
      },
      aspect: 'portrait',
    },
    {
      id: 'pub-portrait-atelier',
      category: 'portraits',
      title: {
        fr: 'Regard d’atelier',
        en: 'Studio light',
        ar: 'نظرة من الأستوديو',
      },
      location: { fr: 'Studio Photostar', en: 'Studio Photostar', ar: 'ستوديو فوتوستار' },
      year: '2026',
      imageUrl: studioAtelierImg,
      alt: {
        fr: 'Photographe dans l’atelier minimaliste baigné de lumière naturelle',
        en: 'Photographer holding a camera inside a sunlit minimalist stone studio',
        ar: 'مصوّر داخل الاستوديو المضاء بالضوء الطبيعي',
      },
      aspect: 'landscape',
    },
  ];

export function getLocalizedPortfolioItems(
  locale: SupportedLocale,
): PortfolioItem[] {
  const categoryLabels = new Map(
    CATEGORY_COPY.map((c) => [c.slug, c.label[locale]]),
  );
  return PORTFOLIO_DATA.map((item) => ({
    id: item.id,
    title: item.title[locale],
    category: item.category,
    categoryLabel: categoryLabels.get(item.category) ?? item.category,
    location: item.location[locale],
    year: item.year,
    imageUrl: item.imageUrl,
    alt: item.alt[locale],
    aspect: item.aspect,
    featured: item.featured,
  }));
}

export const PUBLIC_PORTFOLIO_ITEMS: PortfolioItem[] =
  getLocalizedPortfolioItems('fr');

const SERVICES_DATA: Array<{
  id: string;
  slug: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  deliverables: Record<SupportedLocale, string[]>;
  highlight?: LocalizedText;
}> = [
    {
      id: 'srv-wedding-photo',
      slug: 'Wedding Photography',
      title: {
        fr: 'Wedding Photography',
        en: 'Wedding Photography',
        ar: 'تصوير الأعراس الفوتوغرافي',
      },
      subtitle: {
        fr: 'Reportage éditorial & intemporel',
        en: 'Timeless editorial coverage',
        ar: 'تغطية تحريرية خالدة',
      },
      description: {
        fr: 'Une couverture discrète et artistique des préparatifs jusqu’à l’ouverture de bal, pensée pour traverser les décennies.',
        en: 'Discreet, artistic coverage from preparations to the first dance, crafted to endure across decades.',
        ar: 'تغطية فنية راقية وهادئة منذ لحظات التحضير وحتى ختام السهرة لتبقى خالدة عبر السنين.',
      },
      deliverables: {
        fr: [
          'Préparatifs, cérémonies & réception',
          'Retouche colorimétrique signature',
          'Galerie privée sécurisée avec favoris',
        ],
        en: [
          'Preparations, ceremonies & reception',
          'Signature color grading',
          'Secure private gallery with favorites',
        ],
        ar: [
          'التحضيرات والمراسم وحفل الاستقبال',
          'معالجة لونية خاصة بالاستوديو',
          'معرض خاص مؤمّن مع خاصية المفضلة',
        ],
      },
      highlight: {
        fr: 'Signature du studio',
        en: 'Studio signature',
        ar: 'توقيع الاستوديو',
      },
    },
    {
      id: 'srv-wedding-film',
      slug: 'Wedding Film',
      title: {
        fr: 'Wedding Film',
        en: 'Wedding Film',
        ar: 'أفلام الأعراس السينمائية',
      },
      subtitle: {
        fr: 'Cinématographie narrative 4K',
        en: '4K narrative cinematography',
        ar: 'إخراج سينمائي بدقة 4K',
      },
      description: {
        fr: 'Des films montés comme de véritables courts-métrages émotionnels, mêlant prise de son soignée et étalonnage cinéma.',
        en: 'Films crafted like intimate short cinema pieces with crisp sound design and theatrical color grading.',
        ar: 'أفلام تُخرج كأعمال سينمائية قصيرة مليئة بالمشاعر مع تسجيل صوتي نقي وتلوين احترافي.',
      },
      deliverables: {
        fr: [
          'Teaser cinématographique (2–3 min)',
          'Film long métrage narratif (12–20 min)',
          'Streaming privé haute définition',
        ],
        en: [
          'Cinematic teaser (2–3 min)',
          'Feature narrative film (12–20 min)',
          'Private HD streaming delivery',
        ],
        ar: [
          'مقطع تشويقي سينمائي (2–3 دقائق)',
          'فيلم زفاف رئيسي (12–20 دقيقة)',
          'مشاهدة خاصة عالية الجودة',
        ],
      },
    },
    {
      id: 'srv-photo-video',
      slug: 'Photo + Video',
      title: {
        fr: 'Photo + Video',
        en: 'Photo + Video',
        ar: 'تصوير فوتوغرافي + فيديو',
      },
      subtitle: {
        fr: 'Direction artistique unifiée',
        en: 'Unified artistic direction',
        ar: 'رؤية فنية متناغمة',
      },
      description: {
        fr: 'Une équipe coordonnée de photographes et réalisateurs travaillant à l’unisson pour une cohérence esthétique parfaite.',
        en: 'A coordinated crew of photographers and filmmakers working in harmony for seamless visual cohesion.',
        ar: 'فريق متكامل من المصورين والمخرجين يعملون بتناغم تام لضمان توحيد الجماليات بين الصور والفيلم.',
      },
      deliverables: {
        fr: [
          'Photographe principal + vidéaste dédié',
          'Harmonisation des teintes photo & vidéo',
          'Espace couple unifié photos & films',
        ],
        en: [
          'Lead photographer + dedicated filmmaker',
          'Unified photo & film color palette',
          'Single private couple portal',
        ],
        ar: [
          'مصوّر رئيسي + مخرج فيديو مخصّص',
          'توحيد الألوان بين الصور والفيديو',
          'بوابة زوجية واحدة للصور والأفلام',
        ],
      },
      highlight: {
        fr: 'Le plus demandé',
        en: 'Most requested',
        ar: 'الأكثر طلباً',
      },
    },
    {
      id: 'srv-engagement',
      slug: 'Engagement Session',
      title: {
        fr: 'Engagement Session',
        en: 'Engagement Session',
        ar: 'جلسة تصوير الخطوبة',
      },
      subtitle: {
        fr: 'Séance fiançailles & complicité',
        en: 'Intimate pre-wedding session',
        ar: 'جلسة طبيعية قبل الزفاف',
      },
      description: {
        fr: 'Une parenthèse avant le mariage pour apprivoiser l’objectif en douceur, dans un lieu qui vous ressemble à l’heure dorée.',
        en: 'A relaxed pre-wedding moment to feel natural in front of the lens at golden hour.',
        ar: 'فرصة مريحة قبل الزفاف للتآلف مع العدسة في مكان يعكس شخصيتكم عند الغروب.',
      },
      deliverables: {
        fr: [
          '2 heures de prise de vue en extérieur',
          'Conseils tenues & repérage lumière',
          'Galerie privée sous 7 jours',
        ],
        en: [
          '2 hours of outdoor photography',
          'Styling guidance & light scouting',
          'Private gallery within 7 days',
        ],
        ar: [
          'ساعتا تصوير في موقع خارجي',
          'إرشادات للأزياء واختيار الإضاءة',
          'معرض خاص خلال 7 أيام',
        ],
      },
    },
    {
      id: 'srv-event',
      slug: 'Event Photography',
      title: {
        fr: 'Event Photography',
        en: 'Event Photography',
        ar: 'تصوير المناسبات الخاصة',
      },
      subtitle: {
        fr: 'Événements privés & réceptions',
        en: 'Private galas & celebrations',
        ar: 'حفلات خاصة واستقبالات',
      },
      description: {
        fr: 'Fiançailles, dîners de famille, galas ou lancements exclusifs documentés avec élégance et confidentialité.',
        en: 'Family gatherings, galas, and exclusive launches captured with elegance and discretion.',
        ar: 'حفلات عائلية وعروض خاصة ولقاءات راقية موثّقة بأناقة واحترام كامل للخصوصية.',
      },
      deliverables: {
        fr: [
          'Couverture sur mesure à la demi-journée ou soirée',
          'Livraison rapide d’une sélection famille',
          'Accès restreint aux invités autorisés',
        ],
        en: [
          'Half-day or full-evening coverage',
          'Fast delivery of curated highlights',
          'Restricted access for authorized guests',
        ],
        ar: [
          'تغطية لنصف يوم أو كامل الأمسية',
          'تسليم سريع لمختارات المناسبة',
          'وصول مقتصر على الأشخاص المصرّح لهم',
        ],
      },
    },
    {
      id: 'srv-custom',
      slug: 'Custom Package',
      title: {
        fr: 'Custom Package',
        en: 'Custom Package',
        ar: 'باقة مخصّصة حسب الطلب',
      },
      subtitle: {
        fr: 'Prestation multi-jours & destination',
        en: 'Multi-day & destination weddings',
        ar: 'تغطية لعدة أيام ووجهات خاصة',
      },
      description: {
        fr: 'Mariages sur plusieurs journées, cérémonies étendues ou déplacements hors wilaya : nous composons l’équipe idéale.',
        en: 'Multi-day weddings, extended ceremonies, or travel celebrations tailored with the right team size.',
        ar: 'أعراس متعددة الأيام أو خارج الولاية: نكوّن الفريق الأنسب تماماً لبرنامجكم.',
      },
      deliverables: {
        fr: [
          'Équipe modulable (2 à 5 intervenants)',
          'Couverture multi-lieux & multi-jours',
          'Devis contractuel dédié & figé',
        ],
        en: [
          'Scalable crew (2 to 5 creatives)',
          'Multi-venue & multi-day coverage',
          'Dedicated locked contract quote',
        ],
        ar: [
          'فريق مرن (من 2 إلى 5 مبدعين)',
          'تغطية لعدة مواقع وعدة أيام',
          'عرض سعر تعاقدي ثابت ومخصّص',
        ],
      },
    },
  ];

export function getLocalizedServices(
  locale: SupportedLocale,
): StudioServiceItem[] {
  return SERVICES_DATA.map((s) => ({
    id: s.id,
    slug: s.slug,
    title: s.title[locale],
    subtitle: s.subtitle[locale],
    description: s.description[locale],
    deliverables: s.deliverables[locale],
    highlight: s.highlight?.[locale],
  }));
}

export const STUDIO_SERVICES: StudioServiceItem[] = getLocalizedServices('fr');

const PROCESS_DATA: Array<{
  step: string;
  title: LocalizedText;
  description: LocalizedText;
}> = [
    {
      step: '01',
      title: {
        fr: 'Demande en ligne',
        en: 'Online Inquiry',
        ar: 'طلب عبر الموقع',
      },
      description: {
        fr: 'Partagez votre date, votre lieu et vos envies via notre formulaire de réservation.',
        en: 'Share your date, venue, and vision through our booking form.',
        ar: 'شاركونا تاريخ ومكان مناسبتكم وتفاصيلكم عبر نموذج الحجز.',
      },
    },
    {
      step: '02',
      title: {
        fr: 'Rencontre & Sur-mesure',
        en: 'Consultation',
        ar: 'لقاء وتخصيص العرض',
      },
      description: {
        fr: 'Notre équipe vérifie nos disponibilités et fige un tarif contractuel adapté à votre journée.',
        en: 'We confirm availability and lock a tailored contract price for your day.',
        ar: 'نتحقق من التوفر ونثبّت باقة وسعراً تعاقدياً يناسب مناسبتكم.',
      },
    },
    {
      step: '03',
      title: {
        fr: 'Reportage & Création',
        en: 'Shoot & Craft',
        ar: 'التصوير والإخراج',
      },
      description: {
        fr: 'Nos photographes et monteurs orchestrent la prise de vue, l’étalonnage et le montage.',
        en: 'Our photographers and editors craft every frame with cinematic care.',
        ar: 'يقوم فريقنا بالتصوير والمعالجة اللونية والمونتاج بعناية سينمائية.',
      },
    },
    {
      step: '04',
      title: {
        fr: 'Livraison Privée Sécurisée',
        en: 'Private Delivery',
        ar: 'التسليم الخاص والآمن',
      },
      description: {
        fr: 'Chaque partenaire reçoit son invitation vers votre espace couple privé et sécurisé.',
        en: 'Each partner receives a personal invite to your secure private portal.',
        ar: 'يتلقى كل شريك دعوة شخصية لفتح مساحتكم الخاصة والآمنة.',
      },
    },
  ];

export function getLocalizedBookingSteps(locale: SupportedLocale) {
  return PROCESS_DATA.map((p) => ({
    step: p.step,
    title: p.title[locale],
    description: p.description[locale],
  }));
}

const TESTIMONIALS_DATA: Array<{
  id: string;
  coupleName: string;
  eventLabel: LocalizedText;
  location: LocalizedText;
  quote: LocalizedText;
}> = [
    {
      id: 'test-1',
      coupleName: 'Amine & Sarah',
      eventLabel: {
        fr: 'Mariage Photo + Vidéo',
        en: 'Wedding Photo + Film',
        ar: 'زفاف صور وفيديو',
      },
      location: { fr: 'Alger', en: 'Algiers', ar: 'الجزائر' },
      quote: {
        fr: 'Chaque image respire la justesse et la sérénité. Découvrir nos albums dans notre espace privé à deux a prolongé la magie du mariage.',
        en: 'Every frame radiates warmth and serenity. Exploring our albums together in our private portal extended the magic of our wedding.',
        ar: 'كل صورة تنبض بالصدق والهدوء. تصفّح ألبوماتنا في مساحتنا الخاصة معاً أعاد لنا سحر ليلة الزفاف.',
      },
    },
    {
      id: 'test-2',
      coupleName: 'Yasmine & Karim',
      eventLabel: {
        fr: 'Mariage & Engagement',
        en: 'Wedding & Engagement',
        ar: 'زفاف وخطوبة',
      },
      location: { fr: 'Tipaza', en: 'Tipaza', ar: 'تيبازة' },
      quote: {
        fr: 'Une équipe d’une discrétion remarquable. Aucune pose forcée, une lumière magnifique et un film émouvant.',
        en: 'Remarkably discreet team. Nothing felt staged, the light was timeless, and the film still moves our families.',
        ar: 'فريق في قمة الهدوء والاحترافية. لقطات طبيعية وإضاءة رائعة وفيلم مؤثر للغاية.',
      },
    },
    {
      id: 'test-3',
      coupleName: 'Lina & Mehdi',
      eventLabel: {
        fr: 'Prestation Sur-Mesure',
        en: 'Custom Package',
        ar: 'باقة مخصّصة',
      },
      location: { fr: 'Oran', en: 'Oran', ar: 'وهران' },
      quote: {
        fr: 'De la première rencontre jusqu’à la livraison des originaux HD, tout a été clair, organisé et d’un niveau d’exigence rare.',
        en: 'From our first consultation to receiving the high-resolution originals, everything was effortless and refined.',
        ar: 'من أول لقاء حتى استلام الصور الأصلية عالية الدقة، كان كل شيء منظّماً وراقياً للغاية.',
      },
    },
  ];

export function getLocalizedTestimonials(
  locale: SupportedLocale,
): TestimonialItem[] {
  return TESTIMONIALS_DATA.map((item) => ({
    id: item.id,
    coupleName: item.coupleName,
    eventLabel: item.eventLabel[locale],
    location: item.location[locale],
    quote: item.quote[locale],
  }));
}

export const STUDIO_CONTACT_INFO = {
  email: 'contact@studiophotostar.dz',
  phoneDisplay: '+213 770 352 605',
  phoneHref: 'tel:+213770352605',
  whatsappUrl: 'https://wa.me/213770352605',
  address:
    'V739+572, Maghnia, Tlemcen — Algérie (déplacements nationaux & internationaux)',
  mapsUrl:
    'https://www.google.com/maps/place/V739%2B572,+Maghnia/@34.8528475,-1.7318646,16z/data=!4m6!3m5!1s0xd78f334ffef081d:0xb10f6339e5671bbb!8m2!3d34.852832!4d-1.7319638!16s%2Fg%2F11lrpfp1n9?g_ep=Eg1tbF8yMDI2MTIxNV8wIOC7DCoASAJQAQ%3D%3D',
  mapsEmbedUrl:
    'https://maps.google.com/maps?q=34.852832,-1.7319638&z=16&output=embed',
  hours: 'Sur rendez-vous · Dimanche – Jeudi, 09h30 – 18h30',
  facebookLabel: 'Facebook',
  facebookUrl: 'https://www.facebook.com/share/1F7WqSREXs/?mibextid=wwXIfr',
  tiktokHandle: '@photostar13000',
  tiktokUrl: 'https://tiktok.com/@photostar13000?_r=1&_t=ZS-9CO1pxJzzao',
  instagramHandle: '@studiophotostar',
  instagramUrl: 'https://instagram.com',
  youtubeUrl: 'https://youtube.com',
};

export function getLocalizedStudioContact(locale: SupportedLocale) {
  return {
    ...STUDIO_CONTACT_INFO,
    address:
      locale === 'ar'
        ? 'V739+572، مغنية، تلمسان — الجزائر (تنقّلات وطنية ودولية)'
        : locale === 'en'
          ? 'V739+572, Maghnia, Tlemcen — Algeria (nationwide & destination travel)'
          : STUDIO_CONTACT_INFO.address,
    openMapsLabel:
      locale === 'ar'
        ? 'فتح على خرائط Google'
        : locale === 'en'
          ? 'Open in Google Maps'
          : 'Ouvrir dans Google Maps',
    hours:
      locale === 'ar'
        ? 'بموعد مسبق · الأحد – الخميس، 09:30 – 18:30'
        : locale === 'en'
          ? 'By appointment · Sunday – Thursday, 09:30 – 18:30'
          : STUDIO_CONTACT_INFO.hours,
  };
}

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

export function getLocalizedFallbackPackages(
  locale: SupportedLocale,
): PublicPackageItem[] {
  if (locale === 'fr') return FALLBACK_PUBLIC_PACKAGES;
  if (locale === 'en') {
    return [
      {
        ...FALLBACK_PUBLIC_PACKAGES[0],
        name: 'Essential Collection',
        description:
          'Refined photographic coverage of your ceremony and reception up to 8 hours.',
        features: [
          '1 dedicated senior photographer',
          'Full editorial color grading',
          'Secure private couple gallery (12 months)',
          'Shared partner favorites selection',
        ],
      },
      {
        ...FALLBACK_PUBLIC_PACKAGES[1],
        name: 'Signature Photo & Film',
        description:
          'A seamless blend of editorial photography and cinematic wedding filmmaking all day.',
        features: [
          'Lead photographer + cinema filmmaker',
          '3 min teaser + 4K narrative film',
          'Private gallery & encrypted video streaming',
          'HD & original downloads included',
        ],
      },
      {
        ...FALLBACK_PUBLIC_PACKAGES[2],
        name: 'Prestige Bespoke Collection',
        description:
          'Comprehensive multi-crew coverage including an engagement shoot and extended preparations.',
        features: [
          'Complimentary pre-wedding engagement shoot',
          'Full crew (2 photographers + 2 filmmakers)',
          'Priority 72-hour preview selection',
          'Long-term private R2 archival',
        ],
      },
    ];
  }
  return [
    {
      ...FALLBACK_PUBLIC_PACKAGES[0],
      name: 'الباقة الأساسية',
      description: 'تغطية فوتوغرافية راقية للمراسم وحفل الاستقبال حتى 8 ساعات.',
      features: [
        'مصوّر محترف مخصّص',
        'معالجة لونية تحريرية كاملة',
        'معرض زوجي خاص ومؤمّن (12 شهراً)',
        'مفضلة مشتركة بين الشريكين',
      ],
    },
    {
      ...FALLBACK_PUBLIC_PACKAGES[1],
      name: 'باقة التوقيع (صور وفيلم)',
      description: 'تناغم مثالي بين التصوير الفوتوغرافي والفيلم السينمائي طوال اليوم.',
      features: [
        'مصوّر رئيسي + مخرج سينمائي',
        'مقطع تشويقي 3 دقائق + فيلم 4K',
        'معرض خاص ومشاهدة فيديو مشفّرة',
        'تحميل النسخ الأصلية عالية الدقة',
      ],
    },
    {
      ...FALLBACK_PUBLIC_PACKAGES[2],
      name: 'الباقة الفاخرة حسب الطلب',
      description: 'مرافقة شاملة تتضمن جلسة خطوبة وتغطية موسّعة بفريق متكامل.',
      features: [
        'جلسة خطوبة مجانية قبل الزفاف',
        'فريق كامل (مصوّران + مخرجان)',
        'معاينة أولية خلال 72 ساعة',
        'أرشفة خاصة طويلة الأمد على R2',
      ],
    },
  ];
}
