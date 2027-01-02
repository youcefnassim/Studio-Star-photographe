import { useEffect, useRef } from 'react';
import { ShieldCheck } from 'lucide-react';
import { env } from '@/lib/env';

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          callback: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

interface TurnstileWidgetProps {
  label: string;
  resetTick: number;
  onTokenChange: (token: string | null) => void;
}

export function TurnstileWidget({
  label,
  resetTick,
  onTokenChange,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onTokenChange);

  useEffect(() => {
    onTokenRef.current = onTokenChange;
  });

  useEffect(() => {
    const siteKey = env.turnstileSiteKey;
    if (!siteKey) return;

    let cancelled = false;
    const mountWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Déjà démonté
        }
        widgetIdRef.current = null;
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: 'light',
        callback: (token: string) => {
          if (!cancelled) onTokenRef.current(token);
        },
        'expired-callback': () => {
          if (!cancelled) onTokenRef.current(null);
        },
        'error-callback': () => {
          if (!cancelled) onTokenRef.current(null);
        },
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[data-photostar-turnstile="1"]',
      );
      if (!existingScript) {
        const script = document.createElement('script');
        script.src =
          'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.dataset.photostarTurnstile = '1';
        script.addEventListener('load', mountWidget);
        document.head.appendChild(script);
      } else {
        existingScript.addEventListener('load', mountWidget);
      }
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Déjà démonté
        }
        widgetIdRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (resetTick > 0 && widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Ignorer
      }
    }
  }, [resetTick]);

  if (!env.turnstileSiteKey) return null;

  return (
    <div className="space-y-2 rounded-sm border border-border-light bg-ivory/60 px-3 py-2.5 text-xs text-stone-gray">
      <p className="inline-flex items-center gap-1.5">
        <ShieldCheck className="h-3.5 w-3.5 text-champagne-deep" />
        <span>{label}</span>
      </p>
      <div ref={containerRef} />
    </div>
  );
}
