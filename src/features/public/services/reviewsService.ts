import { z } from 'zod';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseClient, requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError } from '@/services/supabaseService';

const PREVIEW_STORAGE_KEY = 'studio-photostar-reviews-preview';

export interface PublicReview {
  id: string;
  author_name: string;
  event_label: string | null;
  rating: number;
  quote: string;
  created_at: string;
}

export interface AdminReviewRow extends PublicReview {
  is_approved: boolean;
}

export const reviewSubmissionSchema = z.object({
  author_name: z.string().trim().min(2).max(100),
  event_label: z.string().trim().max(100).optional().or(z.literal('')),
  rating: z.number().int().min(1).max(5),
  quote: z.string().trim().min(10).max(800),
  website_url: z.string().max(0).optional().or(z.literal('')),
});

export type ReviewSubmissionValues = z.infer<typeof reviewSubmissionSchema>;

function readPreviewReviews(): PublicReview[] {
  try {
    const raw = window.localStorage.getItem(PREVIEW_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PublicReview =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as PublicReview).id === 'string' &&
        typeof (item as PublicReview).author_name === 'string' &&
        typeof (item as PublicReview).quote === 'string' &&
        typeof (item as PublicReview).rating === 'number',
    );
  } catch {
    return [];
  }
}

function writePreviewReviews(items: PublicReview[]): void {
  try {
    window.localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Stockage local indisponible
  }
}

export async function fetchPublicReviews(): Promise<{
  reviews: PublicReview[];
  source: 'supabase' | 'preview_local';
}> {
  const supabase = getSupabaseClient();
  if (!isSupabaseConfigured || !supabase) {
    return {
      reviews: readPreviewReviews(),
      source: 'preview_local',
    };
  }

  const { data, error } = await supabase
    .from('testimonials')
    .select('id, author_name, event_label, rating, quote, created_at')
    .eq('is_approved', true)
    .order('created_at', { ascending: false })
    .limit(12);

  if (error) {
    throw normalizeServiceError(error, 'Impossible de charger les avis clients.');
  }

  return {
    reviews: (data ?? []) as PublicReview[],
    source: 'supabase',
  };
}

export async function submitPublicReview(
  values: ReviewSubmissionValues,
): Promise<{
  mode: 'moderated' | 'preview_local';
  review?: PublicReview;
}> {
  const cleaned = reviewSubmissionSchema.parse(values);
  if (cleaned.website_url && cleaned.website_url.length > 0) {
    // Piège anti-spam silencieux
    return { mode: 'moderated' };
  }

  const supabase = getSupabaseClient();
  if (!isSupabaseConfigured || !supabase) {
    const newReview: PublicReview = {
      id: `local-${Date.now()}`,
      author_name: cleaned.author_name,
      event_label: cleaned.event_label || null,
      rating: cleaned.rating,
      quote: cleaned.quote,
      created_at: new Date().toISOString(),
    };
    const next = [newReview, ...readPreviewReviews()].slice(0, 20);
    writePreviewReviews(next);
    return { mode: 'preview_local', review: newReview };
  }

  const { error } = await supabase.from('testimonials').insert({
    author_name: cleaned.author_name,
    event_label: cleaned.event_label || null,
    rating: cleaned.rating,
    quote: cleaned.quote,
    is_approved: false,
  });

  if (error) {
    throw normalizeServiceError(error, "Impossible d'envoyer votre avis pour le moment.");
  }

  return { mode: 'moderated' };
}

export async function fetchAdminReviews(): Promise<AdminReviewRow[]> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('testimonials')
    .select('id, author_name, event_label, rating, quote, is_approved, created_at')
    .order('is_approved', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    throw normalizeServiceError(error, 'Impossible de charger la modération des avis.');
  }
  return (data ?? []) as AdminReviewRow[];
}

export async function setReviewApproval(
  reviewId: string,
  isApproved: boolean,
): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase
    .from('testimonials')
    .update({ is_approved: isApproved })
    .eq('id', reviewId);

  if (error) {
    throw normalizeServiceError(error, 'Impossible de modifier cet avis.');
  }
}

export async function deleteAdminReview(reviewId: string): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase
    .from('testimonials')
    .delete()
    .eq('id', reviewId);

  if (error) {
    throw normalizeServiceError(error, 'Impossible de supprimer cet avis.');
  }
}

