import { useQuery } from '@tanstack/react-query';
import { fetchActivePublicPackages } from '@/features/public/services/packagesService';

export function usePublicPackages() {
  return useQuery({
    queryKey: ['public-packages'],
    queryFn: fetchActivePublicPackages,
  });
}

