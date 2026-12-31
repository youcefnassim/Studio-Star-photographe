import { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import photostarLogo from '@/assets/brand/photostar-logo.jpg';
import { useI18n } from '@/hooks/useI18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_STORAGE_KEY = 'studio-photostar-pwa-dismissed';

const COPY = {
  fr: {
    badge: 'Application Web',
    title: 'Installer Studio Photostar',
    desc: 'Accès rapide depuis votre écran d’accueil.',
    cta: 'Télécharger',
    mobileBtn: 'App',
    mobileAria: 'Télécharger l’application web Studio Photostar',
    hideBtn: 'Ne plus afficher',
    closeAria: 'Fermer la bannière',
    iosHint:
      'Sur iPhone/iPad : appuyez sur Partager puis « Sur l’écran d’accueil ».',
    browserHint:
      'Ouvrez le menu du navigateur (⋮) puis sélectionnez « Installer l’application ».',
  },
  en: {
    badge: 'Web App',
    title: 'Install Studio Photostar',
    desc: 'Quick access right from your home screen.',
    cta: 'Install',
    mobileBtn: 'App',
    mobileAria: 'Install Studio Photostar web app',
    hideBtn: 'Don’t show again',
    closeAria: 'Dismiss banner',
    iosHint:
      'On iPhone/iPad: tap Share then choose “Add to Home Screen”.',
    browserHint:
      'Open your browser menu (⋮) and choose “Install app”.',
  },
  ar: {
    badge: 'تطبيق الويب',
    title: 'تثبيت تطبيق ستوديو فوتوستار',
    desc: 'وصول سريع ومباشر من الشاشة الرئيسية لهاتفك.',
    cta: 'تثبيت',
    mobileBtn: 'التطبيق',
    mobileAria: 'تثبيت تطبيق ويب ستوديو فوتوستار',
    hideBtn: 'عدم الإظهار مجدداً',
    closeAria: 'إغلاق الإشعار',
    iosHint:
      'على iPhone/iPad: اضغط على مشاركة ثم اختر «إضافة إلى الشاشة الرئيسية».',
    browserHint:
      'افتح قائمة المتصفح (⋮) ثم اختر «تثبيت التطبيق».',
  },
} as const;

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return true;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true
  );
}

function isIosDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  return (
    /iphone|ipad|ipod/i.test(ua) ||
    (/macintosh/i.test(ua) && window.navigator.maxTouchPoints > 1)
  );
}

export function PwaInstallBanner() {
  const { locale } = useI18n();
  const copy = COPY[locale];

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DISMISS_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [standalone, setStandalone] = useState<boolean>(isRunningStandalone);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (standalone || dismissed) {
      return;
    }

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setStandalone(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [standalone, dismissed]);

  if (standalone || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // Stockage local indisponible
    }
  };

  const handleInstall = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setStandalone(true);
        }
      } catch {
        // Prompt annulé ou indisponible
      } finally {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowGuide((prev) => !prev);
  };

  return (
    <>
      {/* Version compacte mobile : petit bouton flottant en bas à gauche */}
      <div className="fixed bottom-5 start-5 z-40 sm:hidden print:hidden">
        <button
          type="button"
          onClick={() => void handleInstall()}
          aria-label={copy.mobileAria}
          title={copy.mobileAria}
          aria-expanded={showGuide}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-champagne/60 bg-obsidian/95 px-3.5 text-ivory shadow-[0_12px_28px_-8px_rgba(0,0,0,0.75)] backdrop-blur-md transition-transform duration-200 active:scale-95 cursor-pointer"
        >
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-champagne text-obsidian">
            <Download className="h-3.5 w-3.5" />
          </span>
          <span className="text-[11px] font-semibold tracking-[0.12em] uppercase text-champagne-soft">
            {copy.mobileBtn}
          </span>
        </button>
      </div>

      {/* Carte d'aide compacte sur mobile (iOS Safari ou navigateur sans invite native) */}
      {showGuide && (
        <aside
          aria-label={copy.title}
          className="fixed bottom-19 start-4 end-4 z-40 rounded-md border border-champagne/45 bg-obsidian/95 p-3.5 text-ivory shadow-[0_20px_50px_-15px_rgba(0,0,0,0.85)] backdrop-blur-md sm:hidden print:hidden"
        >
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-champagne/60 bg-black p-0.5">
              <img
                src={photostarLogo}
                alt="Studio Photostar"
                className="h-full w-full rounded-full object-cover"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="font-display text-sm font-medium text-ivory">
                {copy.title}
              </p>
              <p className="mt-1 flex items-start gap-1.5 text-[11px] leading-relaxed text-beige/90">
                <Share className="mt-0.5 h-3.5 w-3.5 shrink-0 text-champagne" />
                <span>{isIosDevice() ? copy.iosHint : copy.browserHint}</span>
              </p>
              <button
                type="button"
                onClick={handleDismiss}
                className="mt-2 text-[10px] font-medium tracking-[0.08em] uppercase text-beige/65 underline underline-offset-2 transition-colors hover:text-champagne cursor-pointer"
              >
                {copy.hideBtn}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label={copy.closeAria}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border-dark text-beige/70 transition-colors hover:border-champagne/60 hover:text-champagne cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </aside>
      )}

      {/* Version complète desktop / tablette */}
      <aside
        aria-label={copy.title}
        className="fixed bottom-5 start-5 z-40 hidden w-full max-w-sm rounded-md border border-champagne/45 bg-obsidian/95 p-3.5 text-ivory shadow-[0_20px_50px_-15px_rgba(0,0,0,0.8)] backdrop-blur-md sm:block print:hidden"
      >
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-champagne/60 bg-black p-0.5">
            <img
              src={photostarLogo}
              alt="Studio Photostar"
              className="h-full w-full rounded-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-[0.18em] uppercase text-champagne">
              <Smartphone className="h-3 w-3" />
              <span>{copy.badge}</span>
            </p>
            <p className="mt-0.5 truncate font-display text-base font-medium text-ivory">
              {copy.title}
            </p>
            <p className="mt-0.5 text-xs text-beige/75">{copy.desc}</p>

            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleInstall()}
                className="inline-flex items-center gap-1.5 rounded-full bg-champagne px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.1em] uppercase text-obsidian transition-colors hover:bg-champagne-soft cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{copy.cta}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label={copy.closeAria}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border-dark text-beige/70 transition-colors hover:border-champagne/60 hover:text-champagne cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {showGuide && (
          <div className="mt-3 flex items-start gap-2 rounded-sm border border-champagne/30 bg-charcoal/80 px-3 py-2 text-[11px] leading-relaxed text-beige/90">
            <Share className="mt-0.5 h-3.5 w-3.5 shrink-0 text-champagne" />
            <span>{isIosDevice() ? copy.iosHint : copy.browserHint}</span>
          </div>
        )}
      </aside>
    </>
  );
}

