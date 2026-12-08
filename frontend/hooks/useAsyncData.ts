"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const memoryCache = new Map<string, { data: unknown; updatedAt: number }>();
const invalidationListeners = new Set<(prefix: string) => void>();

export function invalidateCache(keyPrefix = ""): void {
  for (const key of memoryCache.keys()) {
    if (!keyPrefix || key.startsWith(keyPrefix)) {
      memoryCache.delete(key);
    }
  }
  for (const listener of invalidationListeners) {
    listener(keyPrefix);
  }
}

export interface UseAsyncDataOptions {
  enabled?: boolean;
}

export interface UseAsyncDataResult<T> {
  data: T | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useAsyncData<T>(
  cacheKey: string,
  fetcher: () => Promise<T>,
  options: UseAsyncDataOptions = {},
): UseAsyncDataResult<T> {
  const { enabled = true } = options;
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const [data, setData] = useState<T | null>(() => {
    const cached = memoryCache.get(cacheKey);
    return cached ? (cached.data as T) : null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(
    () => enabled && !memoryCache.has(cacheKey),
  );
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const refetch = useCallback(async () => {
    if (!enabled) return;
    setIsLoading(true);
    setError(null);
    try {
      const result = await fetcherRef.current();
      memoryCache.set(cacheKey, { data: result, updatedAt: Date.now() });
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setIsLoading(false);
    }
  }, [cacheKey, enabled]);

  useEffect(() => {
    if (!enabled) return;

    let active = true;

    async function load() {
      if (!memoryCache.has(cacheKey)) {
        await Promise.resolve();
        if (!active) return;
        setIsLoading(true);
      }
      try {
        const result = await fetcherRef.current();
        if (!active) return;
        memoryCache.set(cacheKey, { data: result, updatedAt: Date.now() });
        setData(result);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load data");
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void load();

    const handleInvalidate = (prefix: string) => {
      if (!prefix || cacheKey.startsWith(prefix)) {
        setReloadTick((prev) => prev + 1);
      }
    };
    invalidationListeners.add(handleInvalidate);

    return () => {
      active = false;
      invalidationListeners.delete(handleInvalidate);
    };
  }, [cacheKey, enabled, reloadTick]);

  return { data, isLoading, error, refetch };
}
