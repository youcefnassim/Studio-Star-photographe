import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarHeart, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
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
  Textarea,
} from '@/components/ui/FormControls';
import { LuxurySelect, type LuxurySelectOption } from '@/components/ui/LuxurySelect';
import {
  BOOKING_EVENT_TYPES,
  bookingFormSchema,
  type BookingFormValues,
} from '@/features/bookings/schemas/bookingSchema';
import {
  fetchBookedEventDates,
  submitBookingRequest,
  type SubmitBookingResult,
} from '@/features/bookings/services/bookingService';
import {
  ALGERIA_WILAYAS,
  getCommuneLabel,
  getWilayaLabel,
} from '@/data/algeriaLocations';
import { getLocalizedFallbackPackages } from '@/features/public/data/publicEditorialContent';
import { usePublicPackages } from '@/features/public/hooks/usePublicPackages';
import { useI18n } from '@/hooks/useI18n';
import type { SupportedLocale } from '@/i18n/types';
import { env } from '@/lib/env';
import { formatPriceDZD } from '@/utils/format';

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
          theme?: 'light' | 'dark' | 'auto';
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

const EVENT_TYPE_LABELS: Record<
  (typeof BOOKING_EVENT_TYPES)[number],
  Record<SupportedLocale, string>
> = {
  'Mariage complet': { fr: 'Mariage complet', en: 'Full wedding', ar: 'زفاف كامل' },
  'Cérémonie / Henné': { fr: 'Cérémonie / Henné', en: 'Ceremony / Henna', ar: 'مراسم / حناء' },
  'Séance Engagement': { fr: 'Séance Engagement', en: 'Engagement session', ar: 'جلسة خطوبة' },
  'Séance Couple': { fr: 'Séance Couple', en: 'Couple session', ar: 'جلسة ثنائي' },
  'Portrait Éditorial': { fr: 'Portrait Éditorial', en: 'Editorial portrait', ar: 'بورتريه تحريري' },
  'Événement Privé': { fr: 'Événement Privé', en: 'Private event', ar: 'مناسبة خاصة' },
  'Prestation Sur-Mesure': { fr: 'Prestation Sur-Mesure', en: 'Bespoke package', ar: 'باقة مخصّصة' },
};

export function BookingPage() {
  const [searchParams] = useSearchParams();
  const { notify } = useToast();
  const { locale, t } = useI18n();
  const { data: packagesResult } = usePublicPackages();
  const selectablePackages = useMemo(
    () =>
      packagesResult?.source === 'preview_fallback'
        ? getLocalizedFallbackPackages(locale)
        : (packagesResult?.packages ?? []),
    [locale, packagesResult],
  );

  const initialPackageParam = searchParams.get('package') ?? '';
  const initialServiceParam = searchParams.get('service') ?? '';

  const [formLoadedAtMs, setFormLoadedAtMs] = useState<number>(() =>
    Date.now(),
  );
  const [selectedWilayaCode, setSelectedWilayaCode] = useState<string>('');
  const [selectedCommune, setSelectedCommune] = useState<string>('');
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetTick, setTurnstileResetTick] = useState(0);
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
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
    control,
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

  const watchedEventDate = useWatch({ control, name: 'event_date' });
  const watchedEventType = useWatch({ control, name: 'event_type' }) ?? defaultEventType;
  const watchedPackageId = useWatch({ control, name: 'package_id' }) ?? '';

  const eventTypeOptions = useMemo<LuxurySelectOption<string>[]>(
    () =>
      BOOKING_EVENT_TYPES.map((type) => ({
        value: type,
        label: EVENT_TYPE_LABELS[type][locale],
      })),
    [locale],
  );

  const packageOptions = useMemo<LuxurySelectOption<string>[]>(
    () => [
      { value: '', label: t.booking.packageCustomOption },
      ...selectablePackages.map((pkg) => ({
        value: pkg.id,
        label: `${pkg.name} (${formatPriceDZD(pkg.indicative_price, locale)})`,
      })),
    ],
    [locale, selectablePackages, t.booking.packageCustomOption],
  );

  const wilayaOptions = useMemo<LuxurySelectOption<string>[]>(
    () =>
      ALGERIA_WILAYAS.map((wilaya) => ({
        value: String(wilaya.code),
        label: getWilayaLabel(wilaya, locale),
        searchText: `${wilaya.code} ${wilaya.name_fr} ${wilaya.name_ar}`,
      })),
    [locale],
  );

  const activeWilaya = useMemo(
    () =>
      ALGERIA_WILAYAS.find((w) => String(w.code) === selectedWilayaCode) ?? null,
    [selectedWilayaCode],
  );

  const communeOptions = useMemo<LuxurySelectOption<string>[]>(() => {
    if (!activeWilaya) return [];
    const sorted = [...activeWilaya.communes].sort((a, b) =>
      locale === 'ar'
        ? a.ar.localeCompare(b.ar, 'ar')
        : a.fr.localeCompare(b.fr, 'fr'),
    );
    return sorted.map((commune) => ({
      value: commune.fr,
      label: getCommuneLabel(commune, locale),
      searchText: `${commune.fr} ${commune.ar}`,
    }));
  }, [activeWilaya, locale]);

  const handleWilayaChange = (code: string) => {
    setSelectedWilayaCode(code);
    setSelectedCommune('');
    setValue('venue', '', { shouldValidate: false });
  };

  const handleCommuneChange = (communeFr: string) => {
    setSelectedCommune(communeFr);
    if (!activeWilaya) return;
    const communeObj = activeWilaya.communes.find((c) => c.fr === communeFr);
    if (!communeObj) return;
    const communeLabel = getCommuneLabel(communeObj, locale);
    const wilayaLabel = getWilayaLabel(activeWilaya, locale);
    const formatted =
      locale === 'ar'
        ? `${communeLabel}، ${wilayaLabel}`
        : `${communeLabel}, ${wilayaLabel}`;
    setValue('venue', formatted, { shouldValidate: true });
  };

  useEffect(() => {
    if (!activeWilaya || !selectedCommune) return;
    const communeObj = activeWilaya.communes.find((c) => c.fr === selectedCommune);
    if (!communeObj) return;
    const communeLabel = getCommuneLabel(communeObj, locale);
    const wilayaLabel = getWilayaLabel(activeWilaya, locale);
    const formatted =
      locale === 'ar'
        ? `${communeLabel}، ${wilayaLabel}`
        : `${communeLabel}, ${wilayaLabel}`;
    setValue('venue', formatted, { shouldValidate: false });
  }, [activeWilaya, locale, selectedCommune, setValue]);

  useEffect(() => {
    const siteKey = env.turnstileSiteKey;
    if (!siteKey || submissionResult) return;

    let cancelled = false;
    const renderWidget = () => {
      if (cancelled || !turnstileContainerRef.current || !window.turnstile) return;
      if (turnstileWidgetIdRef.current) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // ignore
        }
        turnstileWidgetIdRef.current = null;
      }
      turnstileWidgetIdRef.current = window.turnstile.render(
        turnstileContainerRef.current,
        {
          sitekey: siteKey,
          theme: 'light',
          callback: (token) => {
            if (!cancelled) setTurnstileToken(token);
          },
          'expired-callback': () => {
            if (!cancelled) setTurnstileToken(null);
          },
          'error-callback': () => {
            if (!cancelled) setTurnstileToken(null);
          },
        },
      );
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      let script = document.querySelector<HTMLScriptElement>(
        'script[data-photostar-turnstile="true"]',
      );
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.dataset.photostarTurnstile = 'true';
        document.head.appendChild(script);
      }
      script.addEventListener('load', renderWidget);
      return () => {
        cancelled = true;
        script?.removeEventListener('load', renderWidget);
        if (turnstileWidgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.remove(turnstileWidgetIdRef.current);
          } catch {
            // ignore
          }
          turnstileWidgetIdRef.current = null;
        }
      };
    }

    return () => {
      cancelled = true;
      if (turnstileWidgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // ignore
        }
        turnstileWidgetIdRef.current = null;
      }
    };
  }, [submissionResult]);
  const { data: bookedDates } = useQuery({
    queryKey: ['booked-event-dates'],
    queryFn: fetchBookedEventDates,
    staleTime: 60_000,
  });
  const isDateBooked =
    Boolean(watchedEventDate) && Boolean(bookedDates?.has(watchedEventDate));

  useEffect(() => {
    if (
      initialPackageParam &&
      packagesResult?.packages.some((p) => p.id === initialPackageParam)
    ) {
      setValue('package_id', initialPackageParam);
    }
  }, [initialPackageParam, packagesResult, setValue]);

  useEffect(() => {
    if (turnstileResetTick > 0 && turnstileWidgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(turnstileWidgetIdRef.current);
      } catch {
        // ignore
      }
    }
  }, [turnstileResetTick]);

  const onSubmit = async (values: BookingFormValues) => {
    setSubmitError(null);
    if (env.turnstileSiteKey && !turnstileToken) {
      setSubmitError(t.booking.turnstileActive);
      return;
    }
    try {
      const result = await submitBookingRequest(values, {
        formLoadedAtMs,
        turnstileToken: turnstileToken ?? undefined,
      });
      setSubmissionResult(result);
      reset();
      setSelectedWilayaCode('');
      setSelectedCommune('');
      setTurnstileToken(null);
      notify({
        tone: 'success',
        title: t.booking.toastSuccessTitle,
        description: t.booking.toastSuccessDesc,
      });
    } catch (err) {
      setTurnstileToken(null);
      setTurnstileResetTick((tick) => tick + 1);
      const message =
        err instanceof Error ? err.message : t.booking.toastErrorTitle;
      setSubmitError(message);
      notify({
        tone: 'error',
        title: t.booking.toastErrorTitle,
        description: message,
      });
    }
  };

  return (
    <div className="overflow-x-clip bg-ivory">
      <section className="bg-obsidian py-18 text-ivory">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Badge tone="champagne">{t.booking.badge}</Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-medium text-ivory sm:text-6xl">
            {t.booking.title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-beige/80">
            {t.booking.description}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div>
          <div>
            {submissionResult ? (
              <Card>
                <CardHeader>
                  <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-success/12 text-success">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <CardTitle>{t.booking.successTitle}</CardTitle>
                  <CardDescription>
                    {t.booking.successRef} :{' '}
                    <code dir="ltr">{submissionResult.bookingId}</code> ·{' '}
                    {t.booking.successStatus} :{' '}
                    <Badge tone="champagne">
                      {t.statuses.booking[submissionResult.status]}
                    </Badge>
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-sm text-obsidian/80">
                  <p>{t.booking.successBody}</p>
                  <p className="rounded-sm border border-border-light bg-ivory p-3.5 text-xs text-stone-gray">
                    {t.booking.successSecurity}
                  </p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setFormLoadedAtMs(Date.now());
                        setSubmissionResult(null);
                      }}
                    >
                      {t.booking.sendAnother}
                    </Button>
                    <Link to={ROUTES.PORTFOLIO}>
                      <Button variant="champagne">
                        {t.booking.explorePortfolio}
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>{t.booking.formTitle}</CardTitle>
                  <CardDescription>{t.booking.formDesc}</CardDescription>
                </CardHeader>
                <CardContent>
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
                      <label htmlFor="website_url">
                        {t.booking.honeypotLabel}
                      </label>
                      <input
                        id="website_url"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        {...register('website_url')}
                      />
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="min-w-0">
                        <Label htmlFor="full_name">{t.booking.fullName}</Label>
                        <Input
                          id="full_name"
                          className="mt-1.5"
                          {...register('full_name')}
                        />
                        <FieldError message={errors.full_name?.message} />
                      </div>

                      <div className="min-w-0">
                        <Label htmlFor="partner_name">
                          {t.booking.partnerName}
                        </Label>
                        <Input
                          id="partner_name"
                          className="mt-1.5"
                          {...register('partner_name')}
                        />
                        <FieldError message={errors.partner_name?.message} />
                      </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="min-w-0">
                        <Label htmlFor="email">{t.booking.email}</Label>
                        <Input
                          id="email"
                          type="email"
                          dir="ltr"
                          className="mt-1.5"
                          {...register('email')}
                        />
                        <FieldError message={errors.email?.message} />
                      </div>

                      <div className="min-w-0">
                        <Label htmlFor="phone">{t.booking.phone}</Label>
                        <Input
                          id="phone"
                          type="tel"
                          dir="ltr"
                          className="mt-1.5"
                          {...register('phone')}
                        />
                        <FieldError message={errors.phone?.message} />
                      </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="min-w-0">
                        <Label htmlFor="event_type">{t.booking.eventType}</Label>
                        <LuxurySelect
                          id="event_type"
                          value={watchedEventType}
                          options={eventTypeOptions}
                          onChange={(val) =>
                            setValue('event_type', val as BookingFormValues['event_type'], {
                              shouldValidate: true,
                            })
                          }
                          className="mt-1.5"
                        />
                        <FieldError message={errors.event_type?.message} />
                      </div>

                      <div className="min-w-0">
                        <Label htmlFor="event_date">{t.booking.eventDate}</Label>
                        <Input
                          id="event_date"
                          type="date"
                          className="mt-1.5"
                          {...register('event_date')}
                        />
                        <FieldError message={errors.event_date?.message} />
                        {isDateBooked && (
                          <p className="mt-1.5 flex items-start gap-1.5 rounded-sm border border-warning/40 bg-warning/10 px-2.5 py-1.5 text-xs text-obsidian/85">
                            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                            <span>{t.booking.dateBookedWarning}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="min-w-0">
                        <Label htmlFor="wilaya_select">
                          {t.booking.wilayaLabel}
                        </Label>
                        <LuxurySelect
                          id="wilaya_select"
                          value={selectedWilayaCode}
                          options={wilayaOptions}
                          placeholder={t.booking.wilayaPlaceholder}
                          searchable
                          searchPlaceholder={t.booking.searchLocationPlaceholder}
                          noResultsLabel={t.booking.noLocationMatch}
                          onChange={handleWilayaChange}
                          className="mt-1.5"
                        />
                        <FieldError
                          message={
                            !selectedWilayaCode ? errors.venue?.message : undefined
                          }
                        />
                      </div>

                      <div className="min-w-0">
                        <Label htmlFor="commune_select">
                          {t.booking.communeLabel}
                        </Label>
                        <LuxurySelect
                          id="commune_select"
                          value={selectedCommune}
                          options={communeOptions}
                          disabled={!activeWilaya}
                          placeholder={t.booking.communePlaceholder}
                          searchable
                          searchPlaceholder={t.booking.searchLocationPlaceholder}
                          noResultsLabel={t.booking.noLocationMatch}
                          onChange={handleCommuneChange}
                          className="mt-1.5"
                        />
                        <FieldError
                          message={
                            selectedWilayaCode ? errors.venue?.message : undefined
                          }
                        />
                      </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="min-w-0">
                        <Label htmlFor="package_id">
                          {t.booking.packageLabel}
                        </Label>
                        <LuxurySelect
                          id="package_id"
                          value={watchedPackageId}
                          options={packageOptions}
                          onChange={(val) =>
                            setValue('package_id', val, {
                              shouldValidate: true,
                            })
                          }
                          className="mt-1.5"
                        />
                        <FieldError message={errors.package_id?.message} />
                      </div>

                      <div className="min-w-0">
                        <Label htmlFor="estimated_budget">
                          {t.booking.budgetLabel}
                        </Label>
                        <Input
                          id="estimated_budget"
                          type="number"
                          dir="ltr"
                          min="1"
                          step="5000"
                          className="mt-1.5"
                          {...register('estimated_budget')}
                        />
                        <FieldError message={errors.estimated_budget?.message} />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="message">{t.booking.messageLabel}</Label>
                      <Textarea
                        id="message"
                        className="mt-1.5"
                        {...register('message')}
                      />
                      <FieldError message={errors.message?.message} />
                    </div>

                    {env.turnstileSiteKey && (
                      <div className="space-y-2 rounded-sm border border-border-light bg-ivory px-4 py-3 text-xs text-stone-gray">
                        <p>{t.booking.turnstileActive}</p>
                        <div ref={turnstileContainerRef} />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-light pt-5">
                      <p className="inline-flex items-center gap-1.5 text-xs text-stone-gray">
                        <ShieldCheck className="h-4 w-4 text-champagne-deep" />
                        {t.booking.pendingNotice}
                      </p>
                      <Button
                        type="submit"
                        variant="champagne"
                        size="lg"
                        className="w-full sm:w-auto"
                        isLoading={isSubmitting}
                        leftIcon={<CalendarHeart className="h-4 w-4" />}
                      >
                        {t.booking.submitCta}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
