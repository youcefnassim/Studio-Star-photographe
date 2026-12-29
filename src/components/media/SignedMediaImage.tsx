import { useState } from 'react';
import { Film, Images } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { MediaType } from '@/types/domain.types';

interface SignedMediaImageProps {
  url?: string;
  alt: string;
  mediaType: MediaType;
  durationSeconds?: number | null;
  className?: string;
  isLoading?: boolean;
  onImageError?: () => void;
}

function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return 'Vidéo';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function SignedMediaImage({
  url,
  alt,
  mediaType,
  durationSeconds,
  className,
  isLoading = false,
  onImageError,
}: SignedMediaImageProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showFallback = !url || failedUrl === url;

  if (isLoading) {
    return (
      <div
        className={cn(
          'flex h-full w-full animate-pulse items-center justify-center bg-surface-muted',
          className,
        )}
      />
    );
  }

  if (showFallback) {
    return (
      <div
        className={cn(
          'flex h-full w-full flex-col items-center justify-center gap-1.5 bg-obsidian/90 text-beige/60',
          className,
        )}
      >
        {mediaType === 'video' ? (
          <>
            <Film className="h-6 w-6 text-champagne" />
            <span className="text-[11px] font-medium">
              {formatDuration(durationSeconds)}
            </span>
          </>
        ) : (
          <Images className="h-6 w-6 text-champagne/45" />
        )}
      </div>
    );
  }

  return (
    <div className={cn('relative h-full w-full overflow-hidden', className)}>
      <img
        src={url}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => {
          setFailedUrl(url);
          onImageError?.();
        }}
        className="h-full w-full object-cover"
      />
      {mediaType === 'video' && (
        <span className="absolute end-2 bottom-2 inline-flex items-center gap-1 rounded-sm bg-obsidian/80 px-2 py-0.5 text-[11px] font-medium text-ivory backdrop-blur-xs">
          <Film className="h-3 w-3 text-champagne" />
          {formatDuration(durationSeconds)}
        </span>
      )}
    </div>
  );
}

