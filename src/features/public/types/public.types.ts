export type PortfolioCategorySlug =
  | 'mariages'
  | 'engagement'
  | 'couple'
  | 'portraits'
  | 'evenements';

export interface PortfolioCategoryMeta {
  slug: PortfolioCategorySlug;
  label: string;
  description: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  category: PortfolioCategorySlug;
  categoryLabel: string;
  location: string;
  year: string;
  imageUrl: string;
  alt: string;
  aspect: 'portrait' | 'landscape';
  featured?: boolean;
}

export interface StudioServiceItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  deliverables: string[];
  highlight?: string;
}

export interface PublicPackageItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  indicative_price: number;
  duration_hours: number;
  estimated_photos: number;
  includes_video: boolean;
  features: string[];
  sort_order: number;
}

export interface TestimonialItem {
  id: string;
  coupleName: string;
  eventLabel: string;
  location: string;
  quote: string;
}

