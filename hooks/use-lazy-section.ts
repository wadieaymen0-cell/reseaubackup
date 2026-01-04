'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

interface UseLazySectionOptions {
  threshold?: number;
  rootMargin?: string;
  enabled?: boolean;
}

export function useLazySection<T = any>(
  fetchFn: () => Promise<T>,
  options: UseLazySectionOptions = {}
): {
  data: T | null;
  loading: boolean;
  error: Error | null;
  ref: React.RefObject<HTMLDivElement>;
  retry: () => void;
} {
  const { threshold = 0.1, rootMargin = '50px', enabled = true } = options;
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const hasLoaded = useRef(false);

  const load = useCallback(async () => {
    if (hasLoaded.current || loading) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const result = await fetchFn();
      setData(result);
      hasLoaded.current = true;
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setLoading(false);
    }
  }, [fetchFn, loading]);

  const retry = useCallback(() => {
    hasLoaded.current = false;
    setData(null);
    setError(null);
    load();
  }, [load]);

  useEffect(() => {
    if (!enabled || hasLoaded.current) return;

    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            load();
            observer.disconnect();
          }
        });
      },
      { threshold, rootMargin }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [enabled, threshold, rootMargin, load]);

  return { data, loading, error, ref, retry };
}

