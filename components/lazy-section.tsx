'use client';

import { ReactNode } from 'react';
import { useLazySection } from '@/hooks/use-lazy-section';
import { SectionSkeleton } from './skeletons/section-skeleton';

interface LazySectionProps<T = any> {
  fetchFn: () => Promise<T>;
  children: (data: T) => ReactNode;
  skeleton?: ReactNode;
  threshold?: number;
  rootMargin?: string;
  enabled?: boolean;
}

export function LazySection<T = any>({
  fetchFn,
  children,
  skeleton,
  threshold = 0.1,
  rootMargin = '50px',
  enabled = true,
}: LazySectionProps<T>) {
  const { data, loading, error, ref, retry } = useLazySection(fetchFn, {
    threshold,
    rootMargin,
    enabled,
  });

  if (error) {
    return (
      <div className="p-4 bg-red-900/20 border border-red-500 rounded-lg">
        <p className="text-red-400 mb-2">Error loading content</p>
        <button
          onClick={retry}
          className="text-sm text-red-300 hover:text-red-200 underline"
        >
          Retry
        </button>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div ref={ref}>
        {skeleton || <SectionSkeleton />}
      </div>
    );
  }

  return <>{children(data)}</>;
}

