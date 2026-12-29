import { useCallback, useEffect, useRef, useState } from 'react';
import { executeMediaUpload } from '@/features/media/services/r2UploadService';
import { MAX_CONCURRENT_UPLOADS, validateMediaFile } from '@/lib/storage/r2';
import type { MediaType } from '@/types/domain.types';

export type UploadQueueStatus =
  | 'queued'
  | 'preparing'
  | 'uploading'
  | 'completing'
  | 'done'
  | 'error'
  | 'cancelled';

export interface UploadQueueItem {
  id: string;
  file: File;
  mediaType: MediaType;
  albumId: string;
  eventId: string;
  status: UploadQueueStatus;
  progress: number;
  error?: string;
}

export function useMediaUploadQueue(
  onItemCompleted?: (albumId: string) => void,
) {
  const [items, setItems] = useState<UploadQueueItem[]>([]);
  const itemsRef = useRef<UploadQueueItem[]>([]);
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const activeCountRef = useRef(0);
  const onCompletedRef = useRef(onItemCompleted);
  const pumpQueueRef = useRef<() => void>(() => {});

  const commitItems = useCallback(
    (updater: (prev: UploadQueueItem[]) => UploadQueueItem[]) => {
      const next = updater(itemsRef.current);
      itemsRef.current = next;
      setItems(next);
      return next;
    },
    [],
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<UploadQueueItem>) => {
      commitItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      );
    },
    [commitItems],
  );

  const runItem = useCallback(
    async (item: UploadQueueItem) => {
      const controller = new AbortController();
      controllersRef.current.set(item.id, controller);
      activeCountRef.current += 1;

      try {
        await executeMediaUpload({
          file: item.file,
          mediaType: item.mediaType,
          albumId: item.albumId,
          eventId: item.eventId,
          callbacks: {
            signal: controller.signal,
            onStageChange: (stage) => updateItem(item.id, { status: stage }),
            onProgress: (progress) => updateItem(item.id, { progress }),
          },
        });
        updateItem(item.id, { status: 'done', progress: 100, error: undefined });
        onCompletedRef.current?.(item.albumId);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          updateItem(item.id, {
            status: 'cancelled',
            error: 'Transfert annulé.',
          });
        } else {
          updateItem(item.id, {
            status: 'error',
            error: err instanceof Error ? err.message : 'Erreur de transfert.',
          });
        }
      } finally {
        controllersRef.current.delete(item.id);
        activeCountRef.current = Math.max(0, activeCountRef.current - 1);
        pumpQueueRef.current();
      }
    },
    [updateItem],
  );

  const pumpQueue = useCallback(() => {
    while (activeCountRef.current < MAX_CONCURRENT_UPLOADS) {
      const nextItem = itemsRef.current.find((i) => i.status === 'queued');
      if (!nextItem) break;
      updateItem(nextItem.id, { status: 'preparing', progress: 1 });
      void runItem(nextItem);
    }
  }, [runItem, updateItem]);

  useEffect(() => {
    onCompletedRef.current = onItemCompleted;
    pumpQueueRef.current = pumpQueue;
  });

  useEffect(() => {
    const controllers = controllersRef.current;
    return () => {
      for (const controller of controllers.values()) {
        controller.abort();
      }
      controllers.clear();
    };
  }, []);

  const enqueueFiles = useCallback(
    (files: FileList | File[], albumId: string, eventId: string) => {
      const list = Array.from(files);
      const nextEntries: UploadQueueItem[] = [];
      const rejections: string[] = [];

      for (const file of list) {
        const validation = validateMediaFile(file);
        if (!validation.valid || !validation.mediaType) {
          rejections.push(`${file.name} : ${validation.error}`);
          continue;
        }
        nextEntries.push({
          id: crypto.randomUUID(),
          file,
          mediaType: validation.mediaType,
          albumId,
          eventId,
          status: 'queued',
          progress: 0,
        });
      }

      if (nextEntries.length > 0) {
        commitItems((prev) => [...nextEntries, ...prev]);
        pumpQueue();
      }

      return { added: nextEntries.length, rejections };
    },
    [commitItems, pumpQueue],
  );

  const cancelItem = useCallback(
    (id: string) => {
      const controller = controllersRef.current.get(id);
      if (controller) {
        controller.abort();
      } else {
        commitItems((prev) =>
          prev.map((item) =>
            item.id === id && item.status === 'queued'
              ? { ...item, status: 'cancelled', error: 'Annulé avant envoi.' }
              : item,
          ),
        );
      }
    },
    [commitItems],
  );

  const retryItem = useCallback(
    (id: string) => {
      commitItems((prev) =>
        prev.map((item) =>
          item.id === id &&
          (item.status === 'error' || item.status === 'cancelled')
            ? { ...item, status: 'queued', progress: 0, error: undefined }
            : item,
        ),
      );
      pumpQueue();
    },
    [commitItems, pumpQueue],
  );

  const clearFinished = useCallback(() => {
    commitItems((prev) =>
      prev.filter(
        (item) =>
          item.status === 'queued' ||
          item.status === 'preparing' ||
          item.status === 'uploading' ||
          item.status === 'completing',
      ),
    );
  }, [commitItems]);

  return {
    items,
    enqueueFiles,
    cancelItem,
    retryItem,
    clearFinished,
  };
}
