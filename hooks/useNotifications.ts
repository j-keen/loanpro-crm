import { useState, useEffect, useCallback, useRef } from 'react';
import { Notification } from '../types';
import {
  fetchNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  subscribeNotifications,
  unsubscribeNotifications,
} from '../services/notificationService';
import { RealtimeChannel } from '@supabase/supabase-js';

interface UseNotificationsOptions {
  memberId: string | null;
  autoRefresh?: boolean;
}

interface UseNotificationsReturn {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  refetch: () => Promise<void>;
}

export function useNotifications({
  memberId,
  autoRefresh = true,
}: UseNotificationsOptions): UseNotificationsReturn {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const mountedRef = useRef(true);

  // 알림 목록 조회
  const fetchData = useCallback(async () => {
    if (!memberId) {
      setNotifications([]);
      setUnreadCount(0);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const [notifs, count] = await Promise.all([
        fetchNotifications({ limit: 15 }),
        getUnreadCount(),
      ]);

      if (mountedRef.current) {
        setNotifications(notifs);
        setUnreadCount(count);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : '알림을 불러오는데 실패했습니다');
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [memberId]);

  // 새 알림 수신 시 처리
  const handleNewNotification = useCallback((notification: Notification) => {
    if (!mountedRef.current) return;

    setNotifications((prev) => {
      // 이미 존재하면 무시
      if (prev.some((n) => n.id === notification.id)) {
        return prev;
      }
      // 새 알림을 맨 앞에 추가, 최대 15개 유지
      return [notification, ...prev].slice(0, 15);
    });

    setUnreadCount((prev) => prev + 1);
  }, []);

  // 알림 읽음 처리
  const handleMarkAsRead = useCallback(async (id: string) => {
    try {
      await markAsRead(id);

      if (mountedRef.current) {
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n
          )
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.error('[useNotifications] Failed to mark as read:', err);
    }
  }, []);

  // 모든 알림 읽음 처리
  const handleMarkAllAsRead = useCallback(async () => {
    try {
      await markAllAsRead();

      if (mountedRef.current) {
        setNotifications((prev) =>
          prev.map((n) => ({ ...n, isRead: true, readAt: new Date().toISOString() }))
        );
        setUnreadCount(0);
      }
    } catch (err) {
      console.error('[useNotifications] Failed to mark all as read:', err);
    }
  }, []);

  // 초기 데이터 로드
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Realtime 구독
  useEffect(() => {
    if (!memberId || !autoRefresh) return;

    // 기존 채널 정리
    if (channelRef.current) {
      unsubscribeNotifications(channelRef.current);
    }

    // 새 채널 구독
    channelRef.current = subscribeNotifications(memberId, handleNewNotification);

    return () => {
      if (channelRef.current) {
        unsubscribeNotifications(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [memberId, autoRefresh, handleNewNotification]);

  // 컴포넌트 언마운트 시 정리
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  return {
    notifications,
    unreadCount,
    loading,
    error,
    markAsRead: handleMarkAsRead,
    markAllAsRead: handleMarkAllAsRead,
    refetch: fetchData,
  };
}
