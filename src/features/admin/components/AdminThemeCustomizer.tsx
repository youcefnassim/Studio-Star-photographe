import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Palette, RotateCcw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input, Label } from '@/components/ui/FormControls';
import {
  applySiteThemeToDocument,
  DEFAULT_SITE_THEME,
  fetchSiteTheme,
  isValidHexColor,
  saveSiteTheme,
  SITE_THEME_PRESETS,
  type SiteThemeColors,
} from '@/features/theme/siteTheme';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/utils/cn';

type ColorFieldKey = keyof Omit<SiteThemeColors, 'preset_key'>;

const COLOR_FIELDS: ReadonlyArray<{
  key: ColorFieldKey;
  label: string;
  hint: string;
}> = [
  {
    key: 'obsidian_color',
    label: 'Couleur principale sombre (Obsidian)',
    hint: 'Header, bannière Hero, footer & textes principaux',
  },
  {
    key: 'charcoal_color',
    label: 'Couleur sombre secondaire (Charcoal)',
    hint: 'Cartes sombres, barre latérale & arrière-plans contrastés',
  },
  {
    key: 'champagne_color',
    label: 'Couleur d’accentuation (Champagne / Or)',
    hint: 'Boutons principaux, badges, filets & détails éditoriaux',
  },
  {
    key: 'ivory_color',
    label: 'Fond clair principal (Ivory)',
    hint: 'Arrière-plan général des pages publiques & formulaires',
  },
  {
    key: 'beige_color',
    label: 'Texte doux / Beige',
    hint: 'Textes secondaires sur fond sombre & cartes claires',
  },
  {
    key: 'stone_gray_color',
    label: 'Gris secondaire',
    hint: 'Sous-titres, légendes & métadonnées',
  },
];

export function AdminThemeCustomizer() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const themeQuery = useQuery({
    queryKey: ['site-theme'],
    queryFn: fetchSiteTheme,
  });

  const [editedDraft, setEditedDraft] = useState<SiteThemeColors | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const draft = editedDraft ?? themeQuery.data ?? DEFAULT_SITE_THEME;
  const persistedRef = useRef<SiteThemeColors>(DEFAULT_SITE_THEME);
  const hasUnsavedRef = useRef(false);

  useEffect(() => {
    persistedRef.current = themeQuery.data ?? DEFAULT_SITE_THEME;
  }, [themeQuery.data]);

  useEffect(() => {
    hasUnsavedRef.current = editedDraft !== null;
  }, [editedDraft]);

  useEffect(() => {
    return () => {
      if (hasUnsavedRef.current) {
        applySiteThemeToDocument(persistedRef.current);
      }
    };
  }, []);

  const handleFieldChange = (key: ColorFieldKey, rawValue: string) => {
    const cleaned = rawValue.replace(/^#+/, '');
    const formatted = `#${cleaned}`;
    const next: SiteThemeColors = {
      ...draft,
      preset_key: 'custom',
      [key]: formatted.toUpperCase(),
    };
    setEditedDraft(next);
    if (isValidHexColor(formatted)) {
      applySiteThemeToDocument(next);
    }
  };

  const handleSelectPreset = (presetKey: string) => {
    const preset = SITE_THEME_PRESETS.find((p) => p.key === presetKey);
    if (!preset) return;
    const next: SiteThemeColors = {
      preset_key: preset.key,
      ...preset.colors,
    };
    setEditedDraft(next);
    applySiteThemeToDocument(next);
  };

  const saveMutation = useMutation({
    mutationFn: (themeToSave: SiteThemeColors) =>
      saveSiteTheme(themeToSave, user?.id ?? null),
    onSuccess: (saved) => {
      setEditedDraft(null);
      queryClient.setQueryData(['site-theme'], saved);
      queryClient.invalidateQueries({ queryKey: ['site-theme'] });
      notify({
        tone: 'success',
        title: 'Palette du site enregistrée',
        description:
          'Les nouvelles couleurs sont actives pour tous les visiteurs.',
      });
    },
    onError: (err) => {
      const rollback = themeQuery.data ?? DEFAULT_SITE_THEME;
      setEditedDraft(null);
      applySiteThemeToDocument(rollback);
      notify({
        tone: 'error',
        title: 'Enregistrement impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const handleResetDefault = () => {
    setConfirmResetOpen(false);
    setEditedDraft(DEFAULT_SITE_THEME);
    applySiteThemeToDocument(DEFAULT_SITE_THEME);
    saveMutation.mutate(DEFAULT_SITE_THEME);
  };

  const allHexValid = COLOR_FIELDS.every((f) => isValidHexColor(draft[f.key]));

  return (
    <Card className="max-w-5xl">
      <CardHeader>
        <CardTitle className="inline-flex items-center gap-2">
          <Palette className="h-5 w-5 text-champagne-deep" />
          Apparence &amp; Couleurs du site vitrine
        </CardTitle>
        <CardDescription>
          Choisissez une palette éditoriale prête à l’emploi ou personnalisez
          chaque couleur manuellement avec aperçu en direct.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Palettes prédéfinies */}
        <div>
          <p className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.14em] uppercase text-obsidian/80">
            <Sparkles className="h-3.5 w-3.5 text-champagne-deep" />
            Palettes prédéfinies
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SITE_THEME_PRESETS.map((preset) => {
              const active = draft.preset_key === preset.key;
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => handleSelectPreset(preset.key)}
                  className={cn(
                    'flex flex-col justify-between gap-2.5 rounded-md border p-3.5 text-start transition-all cursor-pointer',
                    active
                      ? 'border-champagne bg-champagne/10 ring-2 ring-champagne/25'
                      : 'border-border-light bg-white hover:border-champagne/60',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-base font-semibold text-obsidian">
                        {preset.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-stone-gray">
                        {preset.subtitle}
                      </p>
                    </div>
                    {active && (
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-champagne text-obsidian">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[
                      preset.colors.obsidian_color,
                      preset.colors.charcoal_color,
                      preset.colors.champagne_color,
                      preset.colors.beige_color,
                      preset.colors.ivory_color,
                    ].map((hex, i) => (
                      <span
                        key={`${preset.key}-${i}`}
                        aria-hidden="true"
                        style={{ backgroundColor: hex }}
                        className="h-5 w-5 rounded-full border border-black/15"
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sélecteurs manuels + Aperçu */}
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="grid gap-4 sm:grid-cols-2">
            {COLOR_FIELDS.map((field) => {
              const current = draft[field.key];
              const valid = isValidHexColor(current);
              const safePickerHex = valid ? current : '#111111';
              return (
                <div
                  key={field.key}
                  className="rounded-md border border-border-light bg-ivory/40 p-3"
                >
                  <Label htmlFor={`color-${field.key}`}>{field.label}</Label>
                  <p className="mt-0.5 text-[11px] text-stone-gray">
                    {field.hint}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <input
                      id={`color-${field.key}`}
                      type="color"
                      value={safePickerHex}
                      onChange={(e) =>
                        handleFieldChange(field.key, e.target.value)
                      }
                      aria-label={field.label}
                      className="h-10 w-12 shrink-0 cursor-pointer rounded-sm border border-border-light bg-white p-0.5"
                    />
                    <Input
                      type="text"
                      dir="ltr"
                      maxLength={7}
                      value={current}
                      onChange={(e) =>
                        handleFieldChange(field.key, e.target.value)
                      }
                      className={cn(
                        'font-mono text-xs uppercase',
                        !valid && 'border-danger text-danger',
                      )}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Aperçu en direct */}
          <div className="flex flex-col justify-between rounded-md border border-border-light bg-white p-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] uppercase text-obsidian/70">
                Aperçu en direct
              </p>
              <div
                className="mt-3 overflow-hidden rounded-md border border-black/15 shadow-sm"
                style={{ backgroundColor: draft.ivory_color }}
              >
                {/* Mini navbar */}
                <div
                  className="flex items-center justify-between px-4 py-2.5"
                  style={{
                    backgroundColor: draft.obsidian_color,
                    borderBottom: `1px solid ${
                      isValidHexColor(draft.champagne_color)
                        ? `${draft.champagne_color}44`
                        : 'transparent'
                    }`,
                  }}
                >
                  <span
                    className="font-display text-xs tracking-[0.18em] uppercase"
                    style={{ color: draft.ivory_color }}
                  >
                    Studio Photostar
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase"
                    style={{
                      backgroundColor: draft.champagne_color,
                      color: draft.obsidian_color,
                    }}
                  >
                    Réserver
                  </span>
                </div>

                {/* Mini hero sombre */}
                <div
                  className="p-4"
                  style={{ backgroundColor: draft.charcoal_color }}
                >
                  <p
                    className="text-[10px] font-semibold tracking-[0.16em] uppercase"
                    style={{ color: draft.champagne_color }}
                  >
                    Haute Photographie
                  </p>
                  <p
                    className="mt-1 font-display text-lg leading-snug"
                    style={{ color: draft.ivory_color }}
                  >
                    Sublimer l’instant, préserver l’émotion.
                  </p>
                  <p
                    className="mt-1 text-xs"
                    style={{ color: draft.beige_color }}
                  >
                    Direction artistique &amp; récits de mariage sur mesure.
                  </p>
                </div>

                {/* Mini section claire */}
                <div
                  className="p-4"
                  style={{ backgroundColor: draft.ivory_color }}
                >
                  <p
                    className="font-display text-base font-medium"
                    style={{ color: draft.obsidian_color }}
                  >
                    Collections &amp; Prestations
                  </p>
                  <p
                    className="mt-1 text-xs"
                    style={{ color: draft.stone_gray_color }}
                  >
                    Aperçu des textes secondaires sur fond clair.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-light pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                isLoading={saveMutation.isPending}
                onClick={() => setConfirmResetOpen(true)}
              >
                Couleurs par défaut
              </Button>
              <Button
                type="button"
                variant="champagne"
                size="sm"
                disabled={!allHexValid}
                isLoading={saveMutation.isPending}
                onClick={() => saveMutation.mutate(draft)}
              >
                Appliquer au site
              </Button>
            </div>
          </div>
        </div>
      </CardContent>

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={handleResetDefault}
        title="Rétablir les couleurs par défaut ?"
        description="La palette éditoriale Obsidian & Champagne d'origine sera appliquée à tout le site public."
        confirmLabel="Rétablir"
        isLoading={saveMutation.isPending}
      />
    </Card>
  );
}

