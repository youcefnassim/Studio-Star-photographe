import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  Maximize,
  Minimize,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ErrorState, LoadingState } from '@/components/ui/DataState';
import type { ClientMediaRow } from '@/features/client/services/clientPortalService';
import { fetchSingleSignedMediaUrl } from '@/features/media/services/mediaService';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';

interface PrivateMediaLightboxProps {
  items: ClientMediaRow[];
  activeIndex: number | null;
  allowDownload: boolean;
  myFavoriteIds: Set<string>;
  partnerFavoriteIds: Set<string>;
  onToggleFavorite: (media: ClientMediaRow) => void;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
}

export function PrivateMediaLightbox({
  items,
  activeIndex,
  allowDownload,
  myFavoriteIds,
  partnerFavoriteIds,
  onToggleFavorite,
  onClose,
  onSelectIndex,
}: PrivateMediaLightboxProps) {
  const { t } = useI18n();
  const { notify } = useToast();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [zoomedItemId, setZoomedItemId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const isOpen =
    activeIndex !== null && activeIndex >= 0 && activeIndex < items.length;
  const currentItem = isOpen ? items[activeIndex] : null;
  const currentVariant =
    currentItem?.media_type === 'video' ? 'original' : 'preview';

  const mediaUrlQuery = useQuery({
    queryKey: ['private-lightbox-url', currentItem?.id, currentVariant],
    queryFn: () =>
      fetchSingleSignedMediaUrl({
        mediaId: currentItem!.id,
        variant: currentVariant,
      }),
    enabled: Boolean(currentItem),
    staleTime: 8 * 60 * 1000,
  });

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;

    const isVideo = currentItem?.media_type === 'video';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          void document.exitFullscreen();
        } else {
          setZoomedItemId(null);
          onClose();
        }
      } else if (!isVideo && e.key === 'ArrowRight') {
        setZoomedItemId(null);
        onSelectIndex((activeIndex + 1) % items.length);
      } else if (!isVideo && e.key === 'ArrowLeft') {
        setZoomedItemId(null);
        onSelectIndex((activeIndex - 1 + items.length) % items.length);
      }
    };

    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    const containerEl = containerRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFsChange);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFsChange);
      if (containerEl && document.fullscreenElement === containerEl) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, [isOpen, activeIndex, items.length, currentItem?.media_type, onClose, onSelectIndex]);

  if (!isOpen || !currentItem || activeIndex === null) {
    return null;
  }

  const zoomed = zoomedItemId === currentItem.id;
  const isMyFav = myFavoriteIds.has(currentItem.id);
  const isPartnerFav = partnerFavoriteIds.has(currentItem.id);

  const toggleZoom = () => {
    setZoomedItemId((prev) =>
      prev === currentItem.id ? null : currentItem.id,
    );
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Plein écran non supporté sur certains navigateurs mobiles
    }
  };

  const handleDownload = async () => {
    if (!allowDownload) return;
    setDownloading(true);
    try {
      const url = await fetchSingleSignedMediaUrl({
        mediaId: currentItem.id,
        variant: 'original',
        download: true,
      });
      const link = document.createElement('a');
      link.href = url;
      link.download = currentItem.original_filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      notify({
        tone: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'R2',
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={currentItem.original_filename}
      className="fixed inset-0 z-50 flex flex-col bg-obsidian/97 text-ivory backdrop-blur-md"
      onClick={() => {
        setZoomedItemId(null);
        onClose();
      }}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b border-border-dark px-4 py-3 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-[0.18em] uppercase text-champagne">
            {activeIndex + 1} / {items.length} ·{' '}
            {currentItem.media_type === 'video' ? t.common.video : t.common.photo}
            {isPartnerFav ? ` · ${t.client.lightboxPartnerLiked}` : ''}
          </p>
          <h2 className="truncate font-display text-lg font-medium text-ivory sm:text-xl">
            {currentItem.original_filename}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={t.common.favorite}
            onClick={() => onToggleFavorite(currentItem)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-sm border px-3 text-xs font-medium transition-colors ${
              isMyFav
                ? 'border-champagne bg-champagne text-obsidian'
                : 'border-border-dark text-beige hover:border-champagne hover:text-champagne'
            }`}
          >
            <Heart className={`h-4 w-4 ${isMyFav ? 'fill-current' : ''}`} />
            <span className="hidden sm:inline">
              {isMyFav ? t.common.favorite : t.common.like}
            </span>
          </button>

          {allowDownload && (
            <button
              type="button"
              disabled={downloading}
              aria-label={t.common.download}
              onClick={() => void handleDownload()}
              className="inline-flex h-10 items-center gap-1.5 rounded-sm border border-border-dark px-3 text-xs text-beige hover:border-champagne hover:text-champagne disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">{t.common.download}</span>
            </button>
          )}

          {currentItem.media_type === 'photo' && (
            <button
              type="button"
              aria-label={zoomed ? t.common.zoomOut : t.common.zoomIn}
              onClick={toggleZoom}
              className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border-dark text-beige hover:border-champagne hover:text-champagne"
            >
              {zoomed ? (
                <ZoomOut className="h-4 w-4" />
              ) : (
                <ZoomIn className="h-4 w-4" />
              )}
            </button>
          )}

          <button
            type="button"
            aria-label={
              isFullscreen ? t.common.exitFullscreen : t.common.fullscreen
            }
            onClick={() => void toggleFullscreen()}
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border-dark text-beige hover:border-champagne hover:text-champagne"
          >
            {isFullscreen ? (
              <Minimize className="h-4 w-4" />
            ) : (
              <Maximize className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            aria-label={t.common.close}
            onClick={() => {
              setZoomedItemId(null);
              onClose();
            }}
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border-dark text-beige hover:border-champagne hover:text-champagne"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        className="relative flex flex-1 overflow-auto p-4 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {items.length > 1 && (
          <button
            type="button"
            aria-label={t.common.previous}
            onClick={() => {
              setZoomedItemId(null);
              onSelectIndex((activeIndex - 1 + items.length) % items.length);
            }}
            className="fixed top-1/2 start-3 z-20 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border-dark bg-obsidian/80 text-ivory hover:border-champagne hover:text-champagne sm:start-6"
          >
            <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
          </button>
        )}

        {mediaUrlQuery.isLoading ? (
          <LoadingState
            variant="fullscreen"
            label={t.common.loading}
            className="m-auto text-ivory"
          />
        ) : mediaUrlQuery.isError ? (
          <div className="m-auto max-w-md rounded-md bg-white p-4 text-obsidian">
            <ErrorState
              description={
                mediaUrlQuery.error instanceof Error
                  ? mediaUrlQuery.error.message
                  : t.common.errorTitle
              }
              onRetry={() => void mediaUrlQuery.refetch()}
            />
          </div>
        ) : mediaUrlQuery.data ? (
          currentItem.media_type === 'video' ? (
            <video
              key={currentItem.id}
              src={mediaUrlQuery.data}
              controls
              playsInline
              controlsList={allowDownload ? undefined : 'nodownload'}
              onError={() => void mediaUrlQuery.refetch()}
              className="m-auto max-h-[78vh] w-full max-w-5xl rounded-xs shadow-dark"
            />
          ) : (
            <img
              key={currentItem.id}
              src={mediaUrlQuery.data}
              alt={currentItem.original_filename}
              onClick={toggleZoom}
              onError={() => void mediaUrlQuery.refetch()}
              className={`m-auto rounded-xs object-contain shadow-dark ${
                zoomed
                  ? 'max-h-none w-auto max-w-[160vw] cursor-zoom-out'
                  : 'max-h-[80vh] w-auto max-w-full cursor-zoom-in'
              }`}
            />
          )
        ) : null}

        {items.length > 1 && (
          <button
            type="button"
            aria-label={t.common.next}
            onClick={() => {
              setZoomedItemId(null);
              onSelectIndex((activeIndex + 1) % items.length);
            }}
            className="fixed top-1/2 end-3 z-20 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border-dark bg-obsidian/80 text-ivory hover:border-champagne hover:text-champagne sm:end-6"
          >
            <ChevronRight className="h-5 w-5 rtl:rotate-180" />
          </button>
        )}
      </div>

      <div
        className="flex items-center justify-between border-t border-border-dark px-4 py-2.5 text-xs text-stone-gray sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <span>{t.client.lightboxPrivateNote}</span>
        <span className="hidden sm:inline">
          {t.client.lightboxKeyboardHint}
        </span>
      </div>
    </div>
  );
}
