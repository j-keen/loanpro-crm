import { useEffect, useRef, useCallback, useState } from 'react';

interface UseDashboardPollingOptions {
  interval?: number; // 밀리초, 기본값 60000 (1분)
  enabled?: boolean;
}

interface UseDashboardPollingReturn {
  refetch: () => Promise<void>;
  lastUpdated: Date | null;
  isPolling: boolean;
}

export function useDashboardPolling(
  refetchFn: () => Promise<void>,
  options: UseDashboardPollingOptions = {}
): UseDashboardPollingReturn {
  const { interval = 600000, enabled = true } = options;
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isPolling, setIsPolling] = useState(false);

  const safeRefetch = useCallback(async () => {
    if (!mountedRef.current || !enabled) return;

    setIsPolling(true);
    try {
      await refetchFn();
      setLastUpdated(new Date());
    } catch (error) {
      console.error('[Dashboard Polling] Refetch error:', error);
    } finally {
      if (mountedRef.current) {
        setIsPolling(false);
      }
    }
  }, [refetchFn, enabled]);

  useEffect(() => {
    mountedRef.current = true;

    if (enabled) {
      // 초기 타임스탬프 설정
      setLastUpdated(new Date());

      // 인터벌 시작
      intervalRef.current = setInterval(safeRefetch, interval);
    }

    return () => {
      mountedRef.current = false;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [safeRefetch, interval, enabled]);

  return { refetch: safeRefetch, lastUpdated, isPolling };
}
