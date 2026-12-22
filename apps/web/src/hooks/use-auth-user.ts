'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { AuthUser } from '@dfbridge/shared-types';
import { apiFetch, ApiError } from '@/lib/api-client';

export function useAuthUser() {
  const router = useRouter();
  const query = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => apiFetch<{ user: AuthUser }>('/auth/me'),
  });

  useEffect(() => {
    if (query.error instanceof ApiError && query.error.status === 401) {
      router.replace('/login');
    }
  }, [query.error, router]);

  return query;
}
