import { useContext } from 'react';
import {
  ToastContext,
  type ToastContextValue,
} from '@/app/providers/toastContext';

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast doit être utilisé à l’intérieur de ToastProvider.');
  }
  return ctx;
}

