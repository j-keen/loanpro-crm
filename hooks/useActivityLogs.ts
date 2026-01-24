import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { ActivityLog, ActivityActionType, ActivityCategory } from '../types';
import { fetchActivityLogs } from '../services/activityLogService';

export interface UseActivityLogsOptions {
  limit?: number;
  autoRefresh?: boolean;
  refreshInterval?: number;
  actionTypes?: ActivityActionType[];
  actionCategories?: ActivityCategory[];
}

export interface UseActivityLogsReturn {
  activities: ActivityLog[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refetch: () => Promise<void>;
}

const DEFAULT_LIMIT = 20;
const DEFAULT_REFRESH_INTERVAL = 30000; // 30초

/**
 * 활동 로그를 조회하고 실시간 업데이트를 수신하는 훅
 * RLS에 의해 사용자 권한에 따라 자동으로 필터링됨
 */
export function useActivityLogs(
  options: UseActivityLogsOptions = {}
): UseActivityLogsReturn {
  const {
    limit = DEFAULT_LIMIT,
    autoRefresh = true,
    refreshInterval = DEFAULT_REFRESH_INTERVAL,
    actionTypes,
    actionCategories,
  } = options;

  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);

  const mountedRef = useRef(true);
  const fetchingRef = useRef(false);

  // 초기 로드 및 새로고침
  const fetchInitial = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;

    try {
      setLoading(true);
      setError(null);

      const data = await fetchActivityLogs({
        limit: limit + 1, // 다음 페이지 존재 여부 확인용
        offset: 0,
        actionTypes,
        actionCategories,
      });

      if (!mountedRef.current) return;

      // 다음 페이지 존재 여부 확인
      if (data.length > limit) {
        setHasMore(true);
        setActivities(data.slice(0, limit));
      } else {
        setHasMore(false);
        setActivities(data);
      }
      setOffset(0);
    } catch (err) {
      if (!mountedRef.current) return;
      const message = err instanceof Error ? err.message : '활동 로그를 불러오는데 실패했습니다';
      setError(message);
      console.error('[useActivityLogs] Fetch error:', err);
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        fetchingRef.current = false;
      }
    }
  }, [limit, actionTypes, actionCategories]);

  // 더 보기 (페이지네이션)
  const loadMore = useCallback(async () => {
    if (fetchingRef.current || !hasMore) return;
    fetchingRef.current = true;

    try {
      const newOffset = offset + limit;

      const data = await fetchActivityLogs({
        limit: limit + 1,
        offset: newOffset,
        actionTypes,
        actionCategories,
      });

      if (!mountedRef.current) return;

      if (data.length > limit) {
        setHasMore(true);
        setActivities(prev => [...prev, ...data.slice(0, limit)]);
      } else {
        setHasMore(false);
        setActivities(prev => [...prev, ...data]);
      }
      setOffset(newOffset);
    } catch (err) {
      if (!mountedRef.current) return;
      console.error('[useActivityLogs] Load more error:', err);
    } finally {
      if (mountedRef.current) {
        fetchingRef.current = false;
      }
    }
  }, [offset, limit, hasMore, actionTypes, actionCategories]);

  // 수동 새로고침
  const refetch = useCallback(async () => {
    await fetchInitial();
  }, [fetchInitial]);

  // 초기 로드
  useEffect(() => {
    mountedRef.current = true;
    fetchInitial();

    return () => {
      mountedRef.current = false;
    };
  }, [fetchInitial]);

  // Realtime 구독 (새 활동이 추가되면 자동 새로고침)
  useEffect(() => {
    if (!autoRefresh) return;

    const channel = supabase
      .channel('public:activity_logs')
      .on(
        'postgres_changes' as never,
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activity_logs',
        },
        () => {
          console.log('[useActivityLogs] New activity detected, refreshing...');
          if (mountedRef.current) {
            fetchInitial();
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('[useActivityLogs] Subscribed to activity_logs INSERT');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [autoRefresh, fetchInitial]);

  // 주기적 폴링 (백업용)
  useEffect(() => {
    if (!autoRefresh || refreshInterval <= 0) return;

    const intervalId = setInterval(() => {
      if (mountedRef.current && !fetchingRef.current) {
        console.log('[useActivityLogs] Periodic refresh...');
        fetchInitial();
      }
    }, refreshInterval);

    return () => {
      clearInterval(intervalId);
    };
  }, [autoRefresh, refreshInterval, fetchInitial]);

  return {
    activities,
    loading,
    error,
    hasMore,
    loadMore,
    refetch,
  };
}
