import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Fusionne proprement les classes Tailwind CSS en évitant les conflits de utilitaires.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

