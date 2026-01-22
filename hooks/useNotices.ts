// Updated useNotices hook with real-time subscription
import { useState, useEffect, useCallback } from 'react';
import { Notice, TeamMember } from '../types';
import {
  fetchNotices,
  fetchNoticeById,
  createNotice,
  updateNotice,
  deleteNotice,
  toggleNoticePin,
  markNoticeAsRead,
  fetchNoticeReads,
  fetchUnreadUrgentNotices,
  // real‑time helper
  subscribeNoticeUpdates,
} from '../services/noticeService';
import { supabase } from '../lib/supabase';

interface UseNoticesOptions {
  memberId: string;
  memberTeamId: string;
  memberRole: string;
}

interface NoticeReadInfo {
  memberId: string;
  memberName: string;
  readAt: string;
}

export function useNotices({ memberId, memberTeamId, memberRole }: UseNoticesOptions) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [urgentNotices, setUrgentNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 공지사항 목록 조회
  const loadNotices = useCallback(async () => {
    if (!memberId || !memberTeamId || !memberRole) return;

    try {
      setLoading(true);
      setError(null);
      // Fetch all notices to allow client-side filtering for tabs (Active/Upcoming/Past)
      const data = await fetchNotices(memberId, memberTeamId, memberRole, true);
      setNotices(data);

      // 미확인 긴급 공지 조회 using the helper
      // Note: We could filter `data` here but fetching explicitly ensures safety
      const unreadUrgent = await fetchUnreadUrgentNotices(memberId, memberTeamId, memberRole);
      setUrgentNotices(unreadUrgent);
    } catch (err) {
      console.error('[useNotices] loadNotices error:', err);
      setError(err instanceof Error ? err.message : '공지사항을 불러오는데 실패했습니다.');
    } finally {
      setLoading(false);
    }
  }, [memberId, memberTeamId, memberRole]);

  // 초기 로드
  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  // 실시간 구독 (WebSocket) – 변경이 있으면 전체 목록 재로드
  useEffect(() => {
    const channel = subscribeNoticeUpdates(() => {
      // 간단히 전체 재로드 (실제 구현에서는 더 정교하게 업데이트 가능)
      loadNotices();
    });
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // 공지 생성
  const addNotice = useCallback(async (
    notice: Omit<Notice, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<Notice> => {
    try {
      const created = await createNotice(notice);
      await loadNotices(); // 목록 갱신
      return created;
    } catch (err) {
      console.error('[useNotices] addNotice error:', err);
      throw err;
    }
  }, [loadNotices]);

  // 공지 수정
  const editNotice = useCallback(async (
    noticeId: string,
    updates: Partial<Notice>
  ): Promise<Notice> => {
    try {
      const updated = await updateNotice(noticeId, updates);
      setNotices(prev => prev.map(n => n.id === noticeId ? { ...n, ...updated } : n));
      return updated;
    } catch (err) {
      console.error('[useNotices] editNotice error:', err);
      throw err;
    }
  }, []);

  // 공지 삭제
  const removeNotice = useCallback(async (noticeId: string): Promise<void> => {
    try {
      await deleteNotice(noticeId);
      setNotices(prev => prev.filter(n => n.id !== noticeId));
      setUrgentNotices(prev => prev.filter(n => n.id !== noticeId));
    } catch (err) {
      console.error('[useNotices] removeNotice error:', err);
      throw err;
    }
  }, []);

  // 고정/해제
  const pinNotice = useCallback(async (noticeId: string, isPinned: boolean): Promise<void> => {
    try {
      await toggleNoticePin(noticeId, isPinned);
      setNotices(prev => {
        const updated = prev.map(n => n.id === noticeId ? { ...n, isPinned } : n);
        // 고정된 공지를 상단으로 정렬
        return updated.sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
      });
    } catch (err) {
      console.error('[useNotices] pinNotice error:', err);
      throw err;
    }
  }, []);

  // 읽음 표시
  const markAsRead = useCallback(async (noticeId: string): Promise<void> => {
    try {
      await markNoticeAsRead(noticeId, memberId);
      setNotices(prev => prev.map(n => n.id === noticeId ? { ...n, isRead: true } : n));
      setUrgentNotices(prev => prev.filter(n => n.id !== noticeId));
    } catch (err) {
      console.error('[useNotices] markAsRead error:', err);
      throw err;
    }
  }, [memberId]);

  // 읽음 현황 조회 (Admin/Manager)
  const getReadStatus = useCallback(async (noticeId: string): Promise<NoticeReadInfo[]> => {
    try {
      return await fetchNoticeReads(noticeId);
    } catch (err) {
      console.error('[useNotices] getReadStatus error:', err);
      throw err;
    }
  }, []);

  // 미확인 긴급 공지 확인
  const confirmUrgentNotice = useCallback(async (noticeId: string): Promise<void> => {
    await markAsRead(noticeId);
  }, [markAsRead]);

  // 미확인 공지 개수
  const unreadCount = notices.filter(n => !n.isRead).length;

  return {
    notices,
    urgentNotices,
    loading,
    error,
    unreadCount,
    // Actions
    refetch: loadNotices,
    addNotice,
    editNotice,
    removeNotice,
    pinNotice,
    markAsRead,
    getReadStatus,
    confirmUrgentNotice,
  };
}
