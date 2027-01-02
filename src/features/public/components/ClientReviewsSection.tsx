import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MessageSquarePlus, Quote, Star } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ErrorState, LoadingState } from '@/components/ui/DataState';
import { Input, Label, Textarea } from '@/components/ui/FormControls';
import {
  fetchPublicReviews,
  reviewSubmissionSchema,
  submitPublicReview,
} from '@/features/public/services/reviewsService';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/utils/cn';
import { formatDateFr } from '@/utils/statusLabels';

const COPY = {
  fr: {
    kicker: 'Avis Clients',
    title: 'Partagez votre expérience',
    subtitle:
      'Vous avez fait appel à Studio Photostar ? Laissez un avis pour partager votre ressenti avec les futurs mariés.',
    formTitle: 'Ajouter un avis',
    nameLabel: 'Votre nom / Couple *',
    eventLabel: 'Prestation / Ville (facultatif)',
    ratingLabel: 'Votre note *',
    reviewLabel: 'Votre avis *',
    submit: 'Publier mon avis',
    starAria: 'Étoile',
    emptyTitle: 'Aucun avis publié pour le moment',
    emptyDesc:
      'Soyez le premier à partager votre expérience avec Studio Photostar.',
    previewNote:
      'Mode aperçu local : les avis ajoutés ici sont enregistrés sur cet appareil en attendant la connexion Supabase.',
    successModeratedTitle: 'Merci pour votre avis',
    successModeratedDesc:
      'Il a bien été transmis et sera affiché après validation par le studio.',
    successLocalTitle: 'Avis enregistré',
    successLocalDesc: 'Votre avis a été ajouté à la liste ci-contre.',
    validationError:
      'Veuillez renseigner votre nom (2 caractères min.) et votre avis (10 caractères min.).',
    submitError: "Impossible d'envoyer votre avis pour le moment.",
    honeypot: 'Site web (laisser vide)',
  },
  en: {
    kicker: 'Client Reviews',
    title: 'Share your experience',
    subtitle:
      'Worked with Studio Photostar? Leave a review to share your story with future couples.',
    formTitle: 'Add a review',
    nameLabel: 'Your name / Couple *',
    eventLabel: 'Event / City (optional)',
    ratingLabel: 'Your rating *',
    reviewLabel: 'Your review *',
    submit: 'Submit review',
    starAria: 'Star',
    emptyTitle: 'No reviews published yet',
    emptyDesc: 'Be the first to share your experience with Studio Photostar.',
    previewNote:
      'Local preview mode: reviews added here are stored on this device until Supabase is connected.',
    successModeratedTitle: 'Thank you for your review',
    successModeratedDesc:
      'Your review has been submitted and will appear once approved by the studio.',
    successLocalTitle: 'Review saved',
    successLocalDesc: 'Your review has been added to the list.',
    validationError:
      'Please enter your name (at least 2 characters) and review (at least 10 characters).',
    submitError: 'Unable to submit your review right now.',
    honeypot: 'Website (leave blank)',
  },
  ar: {
    kicker: 'آراء العملاء',
    title: 'شاركونا تجربتكم',
    subtitle:
      'هل تعاونتم مع ستوديو فوتوستار؟ أضيفوا رأيكم لمشاركة تجربتكم مع العرسان القادمين.',
    formTitle: 'إضافة رأي',
    nameLabel: 'الاسم / الثنائي *',
    eventLabel: 'المناسبة / المدينة (اختياري)',
    ratingLabel: 'التقييم *',
    reviewLabel: 'رأيكم *',
    submit: 'إرسال الرأي',
    starAria: 'نجمة',
    emptyTitle: 'لا توجد آراء منشورة حالياً',
    emptyDesc: 'كونوا أول من يشارك تجربته مع ستوديو فوتوستار.',
    previewNote:
      'وضع المعاينة المحلية: تُحفظ الآراء على هذا الجهاز مؤقتاً إلى حين ربط قاعدة بيانات Supabase.',
    successModeratedTitle: 'شكراً على رأيكم',
    successModeratedDesc: 'تم استلام رأيكم وسيظهر بعد مراجعة الاستوديو.',
    successLocalTitle: 'تم حفظ الرأي',
    successLocalDesc: 'تمت إضافة رأيكم إلى القائمة.',
    validationError:
      'يرجى إدخال الاسم (حرفين على الأقل) وكتابة رأيكم (10 أحرف على الأقل).',
    submitError: 'تعذّر إرسال الرأي في الوقت الحالي.',
    honeypot: 'الموقع الإلكتروني (اتركه فارغاً)',
  },
} as const;

export function ClientReviewsSection({
  translucent = false,
}: {
  translucent?: boolean;
} = {}) {
  const { locale } = useI18n();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const copy = COPY[locale];

  const [authorName, setAuthorName] = useState('');
  const [eventLabel, setEventLabel] = useState('');
  const [rating, setRating] = useState(5);
  const [quote, setQuote] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedMode, setSubmittedMode] = useState<
    'moderated' | 'preview_local' | null
  >(null);

  const reviewsQuery = useQuery({
    queryKey: ['public-reviews'],
    queryFn: fetchPublicReviews,
  });

  const submitMutation = useMutation({
    mutationFn: submitPublicReview,
    onSuccess: (result) => {
      setSubmittedMode(result.mode);
      setAuthorName('');
      setEventLabel('');
      setRating(5);
      setQuote('');
      setWebsiteUrl('');
      setFormError(null);
      queryClient.invalidateQueries({ queryKey: ['public-reviews'] });
      notify({
        tone: 'success',
        title:
          result.mode === 'moderated'
            ? copy.successModeratedTitle
            : copy.successLocalTitle,
        description:
          result.mode === 'moderated'
            ? copy.successModeratedDesc
            : copy.successLocalDesc,
      });
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : copy.submitError;
      setFormError(msg);
      notify({
        tone: 'error',
        title: copy.submitError,
        description: msg,
      });
    },
  });

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSubmittedMode(null);

    const parsed = reviewSubmissionSchema.safeParse({
      author_name: authorName,
      event_label: eventLabel,
      rating,
      quote,
      website_url: websiteUrl,
    });

    if (!parsed.success) {
      setFormError(copy.validationError);
      return;
    }

    submitMutation.mutate(parsed.data);
  };

  const reviews = reviewsQuery.data?.reviews ?? [];

  return (
    <section
      id="avis"
      className={cn(
        'border-t border-border-light py-20 sm:py-24',
        translucent ? 'bg-white/82 backdrop-blur-[2px]' : 'bg-white',
      )}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-[0.22em] uppercase text-champagne-deep">
            {copy.kicker}
          </p>
          <h2 className="mt-2 font-display text-3xl font-medium text-obsidian sm:text-5xl">
            {copy.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-stone-gray sm:text-base">
            {copy.subtitle}
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          {/* Formulaire d'ajout d'avis */}
          <div className="rounded-md border border-border-light bg-ivory/75 p-6 shadow-editorial sm:p-8 lg:col-span-5">
            <h3 className="inline-flex items-center gap-2 font-display text-2xl font-medium text-obsidian">
              <MessageSquarePlus className="h-5 w-5 text-champagne-deep" />
              {copy.formTitle}
            </h3>

            {submittedMode && (
              <div className="mt-4 flex items-start gap-2.5 rounded-sm border border-success/30 bg-success/10 p-3.5 text-xs text-obsidian">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <div>
                  <p className="font-semibold">
                    {submittedMode === 'moderated'
                      ? copy.successModeratedTitle
                      : copy.successLocalTitle}
                  </p>
                  <p className="mt-0.5 text-obsidian/75">
                    {submittedMode === 'moderated'
                      ? copy.successModeratedDesc
                      : copy.successLocalDesc}
                  </p>
                </div>
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="mt-4 rounded-sm border border-danger/30 bg-danger/10 p-3 text-xs font-medium text-danger"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              {/* Champ honeypot invisible */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="review-website">{copy.honeypot}</label>
                <input
                  id="review-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="review-name">{copy.nameLabel}</Label>
                <Input
                  id="review-name"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="mt-1.5"
                  maxLength={100}
                />
              </div>

              <div>
                <Label htmlFor="review-event">{copy.eventLabel}</Label>
                <Input
                  id="review-event"
                  value={eventLabel}
                  onChange={(e) => setEventLabel(e.target.value)}
                  className="mt-1.5"
                  maxLength={100}
                />
              </div>

              <div>
                <Label>{copy.ratingLabel}</Label>
                <div className="mt-2 flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-label={`${value} ${copy.starAria}`}
                      aria-pressed={rating === value}
                      onClick={() => setRating(value)}
                      className="rounded-sm p-1 transition-transform hover:scale-110 cursor-pointer"
                    >
                      <Star
                        className={cn(
                          'h-6 w-6 transition-colors',
                          value <= rating
                            ? 'fill-champagne text-champagne'
                            : 'text-border-light hover:text-champagne/60',
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label htmlFor="review-quote">{copy.reviewLabel}</Label>
                <Textarea
                  id="review-quote"
                  value={quote}
                  onChange={(e) => setQuote(e.target.value)}
                  className="mt-1.5"
                  rows={4}
                  maxLength={800}
                />
              </div>

              <Button
                type="submit"
                variant="champagne"
                className="w-full"
                isLoading={submitMutation.isPending}
              >
                {copy.submit}
              </Button>
            </form>

            {reviewsQuery.data?.source === 'preview_local' && (
              <p className="mt-4 text-[11px] leading-relaxed text-stone-gray">
                {copy.previewNote}
              </p>
            )}
          </div>

          {/* Liste des avis réels */}
          <div className="flex flex-col justify-center lg:col-span-7">
            {reviewsQuery.isLoading ? (
              <LoadingState rows={3} />
            ) : reviewsQuery.isError ? (
              <ErrorState
                description={
                  reviewsQuery.error instanceof Error
                    ? reviewsQuery.error.message
                    : copy.submitError
                }
                onRetry={() => void reviewsQuery.refetch()}
              />
            ) : reviews.length === 0 ? (
              <div className="flex h-full min-h-64 flex-col items-center justify-center rounded-md border border-dashed border-border-light bg-ivory/40 px-6 py-12 text-center">
                <Quote className="h-8 w-8 text-champagne/60" />
                <h3 className="mt-4 font-display text-2xl font-medium text-obsidian">
                  {copy.emptyTitle}
                </h3>
                <p className="mt-2 max-w-sm text-sm text-stone-gray">
                  {copy.emptyDesc}
                </p>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                {reviews.map((review) => (
                  <blockquote
                    key={review.id}
                    className="flex flex-col justify-between rounded-md border border-border-light bg-ivory/70 p-6"
                  >
                    <div>
                      <div className="flex items-center gap-0.5 text-champagne">
                        {[1, 2, 3, 4, 5].map((value) => (
                          <Star
                            key={value}
                            className={cn(
                              'h-4 w-4',
                              value <= review.rating
                                ? 'fill-champagne text-champagne'
                                : 'text-border-light',
                            )}
                          />
                        ))}
                      </div>
                      <p className="mt-4 text-sm leading-relaxed text-obsidian/85 italic">
                        “{review.quote}”
                      </p>
                    </div>
                    <footer className="mt-5 border-t border-border-light pt-3.5">
                      <p className="font-display text-xl font-semibold text-obsidian">
                        {review.author_name}
                      </p>
                      <p className="text-xs text-stone-gray">
                        {review.event_label ? `${review.event_label} · ` : ''}
                        {formatDateFr(review.created_at, locale)}
                      </p>
                    </footer>
                  </blockquote>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

