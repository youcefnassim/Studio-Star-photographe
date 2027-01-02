import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Settings } from 'lucide-react';
import { AdminThemeCustomizer } from '@/features/admin/components/AdminThemeCustomizer';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { ErrorState, LoadingState } from '@/components/ui/DataState';
import { FieldError, Input, Label } from '@/components/ui/FormControls';
import { WhatsAppIcon } from '@/components/ui/SocialIcons';
import {
  fetchShopPublicConfig,
  updateShopPublicConfig,
} from '@/features/shop/services/shopService';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { requireSupabaseClient } from '@/lib/supabase/client';
import { phoneSchema } from '@/lib/validation/common';
import { normalizeServiceError } from '@/services/supabaseService';
import { buildWhatsAppUrl } from '@/utils/whatsapp';

const settingsSchema = z.object({
  studio_name: z.string().trim().min(2, 'Nom du studio requis.'),
  contact_email: z.string().trim().email('Email invalide.'),
  contact_phone: phoneSchema,
  city: z.string().trim().min(2, 'Ville requise.'),
  signed_url_ttl_seconds: z.coerce
    .number()
    .int()
    .min(60, 'Minimum 60 secondes.')
    .max(7200, 'Maximum 7200 secondes (2 h).'),
  allow_client_zip_default: z.boolean(),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

export function AdminSettingsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: ['studio-settings'],
    queryFn: async () => {
      const supabase = requireSupabaseClient();
      const { data, error } = await supabase
        .from('studio_settings')
        .select('*')
        .eq('id', true)
        .single();
      if (error) {
        throw normalizeServiceError(
          error,
          'Impossible de charger les paramètres.',
        );
      }
      return data;
    },
  });

  const shopConfigQuery = useQuery({
    queryKey: ['shop-public-config'],
    queryFn: fetchShopPublicConfig,
  });

  const [shopWaEnabledDraft, setShopWaEnabledDraft] = useState<boolean | null>(null);
  const [shopWaNumberDraft, setShopWaNumberDraft] = useState<string | null>(null);

  const shopWaEnabled =
    shopWaEnabledDraft ?? shopConfigQuery.data?.whatsappEnabled ?? true;
  const shopWaNumber =
    shopWaNumberDraft ?? shopConfigQuery.data?.whatsappNumber ?? '';

  const saveShopWaMutation = useMutation({
    mutationFn: () =>
      updateShopPublicConfig({
        whatsappEnabled: shopWaEnabled,
        whatsappNumber: shopWaNumber,
        updatedBy: user?.id ?? null,
      }),
    onSuccess: (saved) => {
      setShopWaEnabledDraft(saved.whatsappEnabled);
      setShopWaNumberDraft(saved.whatsappNumber ?? '');
      queryClient.invalidateQueries({ queryKey: ['shop-public-config'] });
      notify({
        tone: 'success',
        title: 'WhatsApp du magasin enregistré',
        description: saved.whatsappEnabled
          ? 'Les commandes magasin utiliseront ce numéro WhatsApp.'
          : 'L’option WhatsApp du magasin est désactivée.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Sauvegarde impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(settingsSchema),
  });

  useEffect(() => {
    if (settingsQuery.data && !isDirty) {
      reset({
        studio_name: settingsQuery.data.studio_name,
        contact_email: settingsQuery.data.contact_email,
        contact_phone: settingsQuery.data.contact_phone,
        city: settingsQuery.data.city,
        signed_url_ttl_seconds: settingsQuery.data.signed_url_ttl_seconds,
        allow_client_zip_default: settingsQuery.data.allow_client_zip_default,
      });
    }
  }, [settingsQuery.data, isDirty, reset]);

  const saveMutation = useMutation({
    mutationFn: async (values: SettingsFormValues) => {
      const supabase = requireSupabaseClient();
      const { error } = await supabase
        .from('studio_settings')
        .update({
          ...values,
          updated_by: user?.id ?? null,
        })
        .eq('id', true);
      if (error) {
        throw normalizeServiceError(
          error,
          'Impossible de sauvegarder les paramètres.',
        );
      }
      return values;
    },
    onSuccess: (savedValues) => {
      reset(savedValues);
      queryClient.invalidateQueries({ queryKey: ['studio-settings'] });
      notify({
        tone: 'success',
        title: 'Paramètres mis à jour',
        description: 'La configuration globale du studio est enregistrée.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Sauvegarde impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  if (settingsQuery.isLoading) return <LoadingState rows={4} />;

  if (settingsQuery.isError) {
    return (
      <ErrorState
        description={
          settingsQuery.error instanceof Error
            ? settingsQuery.error.message
            : 'Erreur de chargement.'
        }
        onRetry={() => void settingsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-border-light pb-5">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
          Configuration Globale · Réservé Owner
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium text-obsidian">
          Paramètres Studio
        </h1>
      </div>

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle className="inline-flex items-center gap-2">
            <Settings className="h-5 w-5 text-champagne-deep" />
            Paramètres généraux &amp; Sécurité médias
          </CardTitle>
          <CardDescription>
            Ces paramètres pilotent notamment la durée de vie maximale des URLs
            signées Cloudflare R2.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit((vals) => saveMutation.mutate(vals))}
            className="space-y-5"
            noValidate
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="st-name">Nom du studio *</Label>
                <Input
                  id="st-name"
                  className="mt-1.5"
                  {...register('studio_name')}
                />
                <FieldError message={errors.studio_name?.message} />
              </div>

              <div>
                <Label htmlFor="st-city">Ville *</Label>
                <Input id="st-city" className="mt-1.5" {...register('city')} />
                <FieldError message={errors.city?.message} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="st-email">Email de contact *</Label>
                <Input
                  id="st-email"
                  type="email"
                  dir="ltr"
                  className="mt-1.5"
                  {...register('contact_email')}
                />
                <FieldError message={errors.contact_email?.message} />
              </div>

              <div>
                <Label htmlFor="st-phone">Téléphone *</Label>
                <Input
                  id="st-phone"
                  type="tel"
                  dir="ltr"
                  className="mt-1.5"
                  {...register('contact_phone')}
                />
                <FieldError message={errors.contact_phone?.message} />
              </div>
            </div>

            <div>
              <Label htmlFor="st-ttl">
                Durée de vie des URLs signées R2 (secondes) *
              </Label>
              <Input
                id="st-ttl"
                type="number"
                min="60"
                max="7200"
                className="mt-1.5 max-w-xs"
                {...register('signed_url_ttl_seconds')}
              />
              <FieldError message={errors.signed_url_ttl_seconds?.message} />
            </div>

            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-champagne"
                {...register('allow_client_zip_default')}
              />
              Autoriser le téléchargement complet (ZIP) par défaut sur les
              nouveaux albums
            </label>

            <div className="border-t border-border-light pt-4">
              <Button
                type="submit"
                variant="champagne"
                isLoading={saveMutation.isPending}
              >
                Enregistrer la configuration
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle className="inline-flex items-center gap-2">
            <WhatsAppIcon className="h-5 w-5 text-[#25D366]" />
            Commandes Magasin — WhatsApp
          </CardTitle>
          <CardDescription>
            Activez la commande rapide par WhatsApp et choisissez le numéro qui
            reçoit les commandes de la boutique (appareils photo &amp; accessoires).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveShopWaMutation.mutate();
            }}
          >
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-obsidian">
              <input
                type="checkbox"
                checked={shopWaEnabled}
                onChange={(e) => setShopWaEnabledDraft(e.target.checked)}
                className="accent-champagne"
              />
              Activer le bouton &laquo; Commander sur WhatsApp &raquo; dans le magasin
            </label>

            <div>
              <Label htmlFor="shop-wa-number">
                Numéro WhatsApp du magasin
              </Label>
              <Input
                id="shop-wa-number"
                type="tel"
                dir="ltr"
                value={shopWaNumber}
                onChange={(e) => setShopWaNumberDraft(e.target.value)}
                className="mt-1.5 max-w-xs"
              />
            </div>

            {shopWaEnabled && shopWaNumber.trim() && buildWhatsAppUrl(shopWaNumber, 'Test Studio Photostar') && (
              <p className="text-xs text-stone-gray">
                Lien actif :{' '}
                <a
                  href={buildWhatsAppUrl(shopWaNumber, 'Bonjour Studio Photostar')}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-champagne-deep underline underline-offset-2"
                >
                  Tester le lien WhatsApp
                </a>
              </p>
            )}

            <div className="border-t border-border-light pt-4">
              <Button
                type="submit"
                variant="champagne"
                isLoading={saveShopWaMutation.isPending}
              >
                Enregistrer WhatsApp magasin
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <AdminThemeCustomizer />
    </div>
  );
}

