'use client';

import { useState, useCallback } from 'react';
import { queuedFetch } from '@/lib/queue/fetch-queue';

interface UseQueuedFetchOptions {
  priority?: number;
  onSuccess?: (data: any) => void;
  onError?: (error: Error) => void;
}

export function useQueuedFetch<T = any>(
  url: string | null,
  options?: RequestInit,
  fetchOptions?: UseQueuedFetchOptions
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const { priority = 0, onSuccess, onError } = fetchOptions || {};

  const execute = useCallback(async () => {
    if (!url) return;

    setLoading(true);
    setError(null);

    try {
      const response = await queuedFetch(url, options, priority);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const json = await response.json();
      setData(json);
      onSuccess?.(json);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
      onError?.(error);
    } finally {
      setLoading(false);
    }
  }, [url, options, priority, onSuccess, onError]);

  return { data, loading, error, execute };
}

