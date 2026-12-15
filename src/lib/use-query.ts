import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Minimal data loader: runs `fn` when the screen gains focus (and again when
 * `deps` change) and exposes refresh state for pull-to-refresh. Keeps the
 * scaffold dependency-free; swap for TanStack Query if caching needs grow.
 */
export function useQuery<T>(fn: () => Promise<{ data: T | null; error: unknown }>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Always call the latest `fn` without re-subscribing on every render.
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });

  const key = JSON.stringify(deps);

  const run = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      const res = await fnRef.current();
      if (res.error) setError((res.error as { message?: string }).message ?? 'Could not load data');
      else {
        setError(null);
        setData(res.data);
      }
      setLoading(false);
      setRefreshing(false);
    },
    // `key` re-creates `run` when the caller's deps change, which re-runs the focus effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  useFocusEffect(
    useCallback(() => {
      run();
    }, [run]),
  );

  return { data, error, loading, refreshing, refresh: () => run(true), reload: () => run() };
}
