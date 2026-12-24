import {
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import {
  ToastContext,
  type ToastItem,
  type ToastTone,
} from '@/app/providers/toastContext';
import { cn } from '@/utils/cn';

const TONE_STYLES: Record<ToastTone, string> = {
  success: 'border-success/40 bg-obsidian text-ivory',
  error: 'border-danger/60 bg-obsidian text-ivory',
  info: 'border-champagne/50 bg-obsidian text-ivory',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    ({ title, description, tone }: Omit<ToastItem, 'id'>) => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => dismiss(id), 5000);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2.5"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-md border px-4 py-3.5 shadow-dark',
                TONE_STYLES[toast.tone],
              )}
            >
              <span className="mt-0.5 shrink-0 text-champagne">
                {toast.tone === 'success' && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                )}
                {toast.tone === 'error' && (
                  <AlertCircle className="h-4 w-4 text-rose-400" />
                )}
                {toast.tone === 'info' && (
                  <Info className="h-4 w-4 text-champagne" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-beige/75">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                aria-label="Fermer la notification"
                onClick={() => dismiss(toast.id)}
                className="rounded-sm p-1 text-beige/60 transition-colors hover:text-ivory"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
