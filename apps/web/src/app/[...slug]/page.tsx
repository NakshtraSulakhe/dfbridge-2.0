'use client';

import React, { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { AuthUser } from '@dfbridge/shared-types';
import { Badge, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { apiFetch, ApiError } from '@/lib/api-client';

export default function ModulePlaceholderPage() {
  const router = useRouter();
  const params = useParams<{ slug?: string[] }>();
  const path = '/' + (params?.slug?.join('/') || '');

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => apiFetch<{ user: AuthUser }>('/auth/me'),
  });

  useEffect(() => {
    if (meQuery.error instanceof ApiError && meQuery.error.status === 401) {
      router.replace('/login');
    }
  }, [meQuery.error, router]);

  if (meQuery.isLoading) {
    return (
      <div className="flex min-h-[100svh] items-center justify-center bg-[var(--ft-canvas)]">
        <LoadingState label="Verifying session..." />
      </div>
    );
  }

  if (meQuery.error && !(meQuery.error instanceof ApiError && meQuery.error.status === 401)) {
    return (
      <div className="flex min-h-[100svh] items-center justify-center bg-[var(--ft-canvas)] p-4">
        <ErrorState message="Failed to load user session." onRetry={() => meQuery.refetch()} />
      </div>
    );
  }

  if (!meQuery.data?.user) {
    return null;
  }

  return (
    <AppShell user={meQuery.data.user}>
      <div className="space-y-6">
        <PageHeader
          title="Scheduled Module Route"
          subtitle={`Route: ${path}`}
          badge={<Badge variant="warning">Pending Milestone</Badge>}
        />
        <EmptyState
          title={`Module Route: ${path}`}
          description="This module route is registered in the Milestone 1 application shell and will be implemented in its scheduled business milestone."
        />
      </div>
    </AppShell>
  );
}
