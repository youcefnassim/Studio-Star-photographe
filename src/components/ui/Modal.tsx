import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  size?: 'md' | 'lg' | 'xl';
  disableClose?: boolean;
  closeLabel?: string;
}

const SIZE_CLASSES = {
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

let openModalCount = 0;
let savedBodyOverflow = '';

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  size = 'lg',
  disableClose = false,
  closeLabel = 'Fermer la fenêtre',
}: ModalProps) {
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);
  const backdropMouseDownRef = useRef(false);
  const dialogContentRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
    disableCloseRef.current = disableClose;
  });

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    if (openModalCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    openModalCount += 1;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !disableCloseRef.current) {
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && dialogContentRef.current) {
        const focusables = dialogContentRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
      previousFocusRef.current?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/75 p-4 backdrop-blur-xs sm:p-6"
      onMouseDown={(e) => {
        backdropMouseDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          backdropMouseDownRef.current &&
          !disableClose
        ) {
          onClose();
        }
        backdropMouseDownRef.current = false;
      }}
    >
      <div
        ref={dialogContentRef}
        className={cn(
          'luxury-scrollbar max-h-[88vh] w-full overflow-y-auto rounded-md border border-border-light bg-white text-obsidian shadow-dark',
          SIZE_CLASSES[size],
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-border-light bg-white px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-medium text-obsidian">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-xs text-stone-gray">{description}</p>
            )}
          </div>
          <button
            type="button"
            aria-label={closeLabel}
            disabled={disableClose}
            onClick={onClose}
            className="rounded-sm p-1.5 text-stone-gray transition-colors hover:bg-surface-muted hover:text-obsidian disabled:opacity-40 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
