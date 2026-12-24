import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  CalendarHeart,
  CheckCircle2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { useToast } from '@/hooks/useToast';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import {
  FieldError,
  Input,
  Label,
  Select,
  Textarea,
} from '@/components/ui/FormControls';
import {
  BOOKING_EVENT_TYPES,
  bookingFormSchema,
  type BookingFormValues,
} from '@/features/bookings/schemas/bookingSchema';
import {
  submitBookingRequest,
  type SubmitBookingResult,
} from '@/features/bookings/services/bookingService';
import { STUDIO_CONTACT_INFO } from '@/features/public/data/publicEditorialContent';
import { usePublicPackages } from '@/features/public/hooks/usePublicPackages';
import { env, isSupabaseConfigured } from '@/lib/env';
import { formatPriceDZD } from '@/utils/format';

export function BookingPage() {
  const [searchParams] = useSearchParams();
  const { notify } = useToast();
  const { data: packagesResult } = usePublicPackages();

  const initialPackageParam = searchParams.get('package') ?? '';
  const initialServiceParam = searchParams.get('service') ?? '';

  const [formLoadedAtMs, setFormLoadedAtMs] = useState<number>(() =>
    Date.now(),
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] =
    useState<SubmitBookingResult | null>(null);

  const defaultEventType =
    initialServiceParam === 'Engagement Session'
      ? 'Séance Engagement'
      : initialServiceParam === 'Event Photography'
        ? 'Événement Privé'
        : initialServiceParam === 'Custom Package'
          ? 'Prestation Sur-Mesure'
          : 'Mariage complet';

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: {
      full_name: '',
      partner_name: '',
      email: '',
      phone: '',
      event_type: defaultEventType,
      event_date: '',
      venue: '',
      package_id: initialPackageParam,
      estimated_budget: '',
      message: '',
      website_url: '',
    },
  });

  useEffect(() => {
    if (
      initialPackageParam &&
      packagesResult?.packages.some((p) => p.id === initialPackageParam)
    ) {
      setValue('package_id', initialPackageParam);
    }
  }, [initialPackageParam, packagesResult, setValue]);

  const onSubmit = async (values: BookingFormValues) => {
    setSubmitError(null);
    try {
      const result = await submitBookingRequest(values, {
        formLoadedAtMs,
      });
      setSubmissionResult(result);
      reset();
      notify({
        tone: 'success',
        title: 'Demande envoyée',
        description:
          'Votre demande a été enregistrée avec le statut en attente (pending).',
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Impossible d'envoyer votre demande.";
      setSubmitError(message);
      notify({
        tone: 'error',
        title: 'Envoi impossible',
        description: message,
      });
    }
  };

  return (
    <div className="bg-ivory">
      <section className="bg-obsidian py-18 text-ivory">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Badge tone="champagne">Réservation</Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-medium text-ivory sm:text-6xl">
            Demande de Réservation
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-beige/80">
            Partagez les détails de votre événement. Chaque demande est étudiée
            personnellement par le studio avant toute confirmation ou création de
            dossier client.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            {submissionResult ? (
              <Card>
                <CardHeader>
                  <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-success/12 text-success">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <CardTitle>Votre demande a bien été transmise</CardTitle>
                  <CardDescription>
                    Référence : <code>{submissionResult.bookingId}</code> ·
                    Statut : <Badge tone="champagne">{submissionResult.status}</Badge>
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-sm text-obsidian/80">
                  <p>
                    Notre équipe va vérifier nos disponibilités pour votre date et
                    vous contacter très prochainement par email ou téléphone.
                  </p>
                  <p className="rounded-sm border border-border-light bg-ivory p-3.5 text-xs text-stone-gray">
                    Pour votre sécurité, aucun compte client n’est créé
                    automatiquement lors d’une demande. L’accès à l’espace couple
                    privé est activé ultérieurement sur invitation du studio.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setFormLoadedAtMs(Date.now());
                        setSubmissionResult(null);
                      }}
                    >
                      Envoyer une autre demande
                    </Button>
                    <Link to={ROUTES.PORTFOLIO}>
                      <Button variant="champagne">Explorer le portfolio</Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Parlez-nous de votre journée</CardTitle>
                  <CardDescription>
                    Tous les champs marqués d’un astérisque (*) sont requis.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {!isSupabaseConfigured && (
                    <div
                      role="alert"
                      className="mb-6 flex items-start gap-3 rounded-sm border border-warning/35 bg-warning/10 p-4 text-xs text-obsidian"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                      <div>
                        <p className="font-semibold">
                          Backend Supabase non encore connecté
                        </p>
                        <p className="mt-1 text-obsidian/75">
                          Vous pouvez tester la validation complète du formulaire,
                          mais l’envoi effectif vers l’Edge Function{' '}
                          <code>create-booking</code> sera actif une fois{' '}
                          <code>.env.local</code> et la Phase 4 déployés. Contact
                          direct :{' '}
                          <a
                            href={`mailto:${STUDIO_CONTACT_INFO.email}`}
                            className="underline"
                          >
                            {STUDIO_CONTACT_INFO.email}
                          </a>
                          .
                        </p>
                      </div>
                    </div>
                  )}

                  {submitError && (
                    <div
                      role="alert"
                      className="mb-6 rounded-sm border border-danger/30 bg-danger/10 p-4 text-xs font-medium text-danger"
                    >
                      {submitError}
                    </div>
                  )}

                  <form
                    onSubmit={handleSubmit(onSubmit)}
                    className="space-y-6"
                    noValidate
                  >
                    {/* Champ honeypot invisible pour les robots */}
                    <div className="sr-only" aria-hidden="true">
                      <label htmlFor="website_url">Site web (laisser vide)</label>
                      <input
                        id="website_url"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        {...register('website_url')}
                      />
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="full_name">Nom et prénom *</Label>
                        <Input
                          id="full_name"
                          placeholder="Sarah Benali"
                          className="mt-1.5"
                          {...register('full_name')}
                        />
                        <FieldError message={errors.full_name?.message} />
                      </div>

                      <div>
                        <Label htmlFor="partner_name">Nom du partenaire</Label>
                        <Input
                          id="partner_name"
                          placeholder="Amine Mansouri"
                          className="mt-1.5"
                          {...register('partner_name')}
                        />
                        <FieldError message={errors.partner_name?.message} />
                      </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="email">Adresse email *</Label>
                        <Input
                          id="email"
                          type="email"
                          placeholder="vous@exemple.com"
                          className="mt-1.5"
                          {...register('email')}
                        />
                        <FieldError message={errors.email?.message} />
                      </div>

                      <div>
                        <Label htmlFor="phone">Téléphone *</Label>
                        <Input
                          id="phone"
                          type="tel"
                          placeholder="+213 550 00 00 00"
                          className="mt-1.5"
                          {...register('phone')}
                        />
                        <FieldError message={errors.phone?.message} />
                      </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="event_type">Type d’événement *</Label>
                        <Select
                          id="event_type"
                          className="mt-1.5"
                          {...register('event_type')}
                        >
                          {BOOKING_EVENT_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </Select>
                        <FieldError message={errors.event_type?.message} />
                      </div>

                      <div>
                        <Label htmlFor="event_date">Date souhaitée *</Label>
                        <Input
                          id="event_date"
                          type="date"
                          className="mt-1.5"
                          {...register('event_date')}
                        />
                        <FieldError message={errors.event_date?.message} />
                      </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="venue">Lieu / Wilaya *</Label>
                        <Input
                          id="venue"
                          placeholder="Villa des Oliviers, Alger"
                          className="mt-1.5"
                          {...register('venue')}
                        />
                        <FieldError message={errors.venue?.message} />
                      </div>

                      <div>
                        <Label htmlFor="package_id">Formule souhaitée</Label>
                        <Select
                          id="package_id"
                          className="mt-1.5"
                          {...register('package_id')}
                        >
                          <option value="">
                            Prestation sur mesure / À définir ensemble
                          </option>
                          {(packagesResult?.packages ?? []).map((pkg) => (
                            <option key={pkg.id} value={pkg.id}>
                              {pkg.name} ({formatPriceDZD(pkg.indicative_price)})
                            </option>
                          ))}
                        </Select>
                        <FieldError message={errors.package_id?.message} />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="estimated_budget">
                        Budget indicatif en DA (facultatif)
                      </Label>
                      <Input
                        id="estimated_budget"
                        type="number"
                        min="0"
                        step="5000"
                        placeholder="Ex. 185000"
                        className="mt-1.5"
                        {...register('estimated_budget')}
                      />
                      <FieldError message={errors.estimated_budget?.message} />
                    </div>

                    <div>
                      <Label htmlFor="message">
                        Votre histoire, attentes &amp; détails importants *
                      </Label>
                      <Textarea
                        id="message"
                        placeholder="Décrivez le déroulé envisagé, le nombre approximatif d’invités, vos priorités photo/vidéo..."
                        className="mt-1.5"
                        {...register('message')}
                      />
                      <FieldError message={errors.message?.message} />
                    </div>

                    {env.turnstileSiteKey && (
                      <div className="rounded-sm border border-border-light bg-ivory px-4 py-3 text-xs text-stone-gray">
                        Vérification anti-spam Cloudflare Turnstile activée ({env.turnstileSiteKey.slice(0, 8)}…).
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-light pt-5">
                      <p className="inline-flex items-center gap-1.5 text-xs text-stone-gray">
                        <ShieldCheck className="h-4 w-4 text-champagne-deep" />
                        Demande protégée — statut initial <code>pending</code>
                      </p>
                      <Button
                        type="submit"
                        variant="champagne"
                        size="lg"
                        isLoading={isSubmitting}
                        leftIcon={<CalendarHeart className="h-4 w-4" />}
                      >
                        Envoyer ma demande
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}
          </div>

          <aside className="space-y-6 lg:col-span-4">
            <Card surface="dark">
              <CardHeader>
                <CardTitle className="text-ivory">
                  Ce qui se passe ensuite
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-beige/80">
                <p>
                  <strong className="text-champagne">1. Réception :</strong>{' '}
                  votre demande rejoint notre file de réservations en attente sans
                  engagement immédiat.
                </p>
                <p>
                  <strong className="text-champagne">2. Échange studio :</strong>{' '}
                  nous vous répondons sous 24 à 48 h ouvrées pour convenir d’un
                  appel ou d’une rencontre.
                </p>
                <p>
                  <strong className="text-champagne">
                    3. Espace couple privé :
                  </strong>{' '}
                  une fois votre événement confirmé, chaque partenaire reçoit son
                  invitation nominative sécurisée.
                </p>
              </CardContent>
            </Card>

            <div className="rounded-md border border-border-light bg-white p-6">
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-champagne-deep" />
                <div>
                  <h2 className="font-display text-xl font-medium text-obsidian">
                    Protection des données
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-stone-gray">
                    Vos coordonnées servent exclusivement à traiter votre demande
                    de prestation et ne sont jamais partagées avec des tiers.
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
