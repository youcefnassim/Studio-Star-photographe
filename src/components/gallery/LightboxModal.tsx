import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, MapPin, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useState } from 'react';
import type { PortfolioItem } from '@/features/public/types/public.types';

interface LightboxModalProps {
  items: PortfolioItem[];
  activeIndex: number | null;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
}

export function LightboxModal({
  items,
  activeIndex,
  onClose,
  onSelectIndex,
}: LightboxModalProps) {
  const [zoomed, setZoomed] = useState(false);

  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < items.length;
  const currentItem = isOpen ? items[activeIndex] : null;

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowRight') {
        setZoomed(false);
        onSelectIndex((activeIndex + 1) % items.length);
      } else if (event.key === 'ArrowLeft') {
        setZoomed(false);
        onSelectIndex((activeIndex - 1 + items.length) % items.length);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, activeIndex, items.length, onClose, onSelectIndex]);

  const goPrev = () => {
    if (activeIndex === null) return;
    setZoomed(false);
    onSelectIndex((activeIndex - 1 + items.length) % items.length);
  };

  const goNext = () => {
    if (activeIndex === null) return;
    setZoomed(false);
    onSelectIndex((activeIndex + 1) % items.length);
  };

  return (
    <AnimatePresence>
      {isOpen && currentItem && activeIndex !== null && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Aperçu photographique : ${currentItem.title}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex flex-col bg-obsidian/96 text-ivory backdrop-blur-md"
          onClick={onClose}
        >
          {/* Barre supérieure */}
          <div
            className="flex items-center justify-between border-b border-border-dark px-4 py-3 sm:px-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="text-[11px] font-medium tracking-[0.2em] uppercase text-champagne">
                {currentItem.categoryLabel} — {activeIndex + 1} / {items.length}
              </p>
              <h2 className="truncate font-display text-xl font-medium text-ivory sm:text-2xl">
                {currentItem.title}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={zoomed ? 'Réduire le zoom' : 'Agrandir la photo'}
                onClick={() => setZoomed((prev) => !prev)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border-dark text-beige/80 transition-colors hover:border-champagne hover:text-champagne"
              >
                {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
              </button>
              <button
                type="button"
                aria-label="Fermer la visionneuse"
                onClick={onClose}
                className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border-dark text-beige/80 transition-colors hover:border-champagne hover:text-champagne"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Zone image */}
          <div
            className="relative flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            {items.length > 1 && (
              <button
                type="button"
                aria-label="Photo précédente"
                onClick={goPrev}
                className="fixed left-3 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full border border-border-dark bg-obsidian/80 text-ivory transition-colors hover:border-champagne hover:text-champagne sm:left-6"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <motion.img
              key={currentItem.id}
              src={currentItem.imageUrl}
              alt={currentItem.alt}
              initial={{ opacity: 0.4, scale: 0.98 }}
              animate={{ opacity: 1, scale: zoomed ? 1.45 : 1 }}
              transition={{ duration: 0.25 }}
              onClick={() => setZoomed((prev) => !prev)}
              className={`max-h-[75vh] w-auto max-w-full rounded-xs object-contain shadow-dark transition-transform ${
                zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
              }`}
            />

            {items.length > 1 && (
              <button
                type="button"
                aria-label="Photo suivante"
                onClick={goNext}
                className="fixed right-3 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full border border-border-dark bg-obsidian/80 text-ivory transition-colors hover:border-champagne hover:text-champagne sm:right-6"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Pied de visionneuse */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-t border-border-dark px-4 py-3 text-xs text-beige/75 sm:px-6"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-champagne" />
              {currentItem.location} · {currentItem.year}
            </span>
            <span className="hidden sm:inline text-stone-gray">
              Navigation clavier : ← → · Échap pour fermer
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

