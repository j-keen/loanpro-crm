import { supabase } from '../lib/supabase';
import { Notification, NotificationType, NotificationEntityType } from '../types';
import { dbToNotification, notificationToDb, DbNotification } from './transformers';
import { RealtimeChannel } from '@supabase/supabase-js';

// 알림 생성 파라미터 타입
export interface CreateNotificationParams {
  recipientMemberId: string;
  title: string;
  message: string;
  notificationType: NotificationType;
  entityType?: NotificationEntityType | null;
  entityId?: string | null;
}

// 알림 생성
export async function createNotification(params: CreateNotificationParams): Promise<void> {
  const data = notificationToDb({
    recipientMemberId: params.recipientMemberId,
    title: params.title,
    message: params.message,
    notificationType: params.notificationType,
    entityType: params.entityType || null,
    entityId: params.entityId || null,
  });

  const { error } = await supabase
    .from('notifications')
    .insert(data);

  if (error) {
    console.error('[notificationService] Failed to create notification:', error);
    throw error;
  }
}

// 여러 수신자에게 알림 일괄 생성
export async function createNotifications(
  recipients: string[],
  params: Omit<CreateNotificationParams, 'recipientMemberId'>
): Promise<void> {
  if (recipients.length === 0) return;

  const notifications = recipients.map(recipientMemberId =>
    notificationToDb({
      recipientMemberId,
      title: params.title,
      message: params.message,
      notificationType: params.notificationType,
      entityType: params.entityType || null,
      entityId: params.entityId || null,
    })
  );

  const { error } = await supabase
    .from('notifications')
    .insert(notifications);

  if (error) {
    console.error('[notificationService] Failed to create notifications:', error);
    throw error;
  }
}

// 알림 목록 조회 (본인 것만, RLS 적용)
export async function fetchNotifications(options: {
  limit?: number;
  offset?: number;
  unreadOnly?: boolean;
} = {}): Promise<Notification[]> {
  const { limit = 15, offset = 0, unreadOnly = false } = options;

  let query = supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (unreadOnly) {
    query = query.eq('is_read', false);
  }

  const { data, error } = await query;

  if (error) {
    console.error('[notificationService] Failed to fetch notifications:', error);
    throw error;
  }

  return (data as DbNotification[]).map(dbToNotification);
}

// 미읽은 알림 수 조회
export async function getUnreadCount(): Promise<number> {
  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('is_read', false);

  if (error) {
    console.error('[notificationService] Failed to get unread count:', error);
    return 0;
  }

  return count || 0;
}

// 알림 읽음 처리
export async function markAsRead(notificationId: string): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({
      is_read: true,
      read_at: new Date().toISOString(),
    })
    .eq('id', notificationId);

  if (error) {
    console.error('[notificationService] Failed to mark as read:', error);
    throw error;
  }
}

// 모든 알림 읽음 처리
export async function markAllAsRead(): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({
      is_read: true,
      read_at: new Date().toISOString(),
    })
    .eq('is_read', false);

  if (error) {
    console.error('[notificationService] Failed to mark all as read:', error);
    throw error;
  }
}

// Realtime 구독 - 새 알림 감지
export function subscribeNotifications(
  memberId: string,
  callback: (notification: Notification) => void
): RealtimeChannel {
  const channel = supabase
    .channel(`notifications:${memberId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `recipient_member_id=eq.${memberId}`,
      },
      (payload) => {
        console.log('[notificationService] New notification received:', payload);
        const notification = dbToNotification(payload.new as DbNotification);
        callback(notification);
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.log('[notificationService] Subscribed to notifications');
      }
    });

  return channel;
}

// 구독 해제
export function unsubscribeNotifications(channel: RealtimeChannel): void {
  supabase.removeChannel(channel);
}

// ============================================
// 알림 트리거 헬퍼 함수들
// ============================================

/**
 * 신규 고객 접수 알림 (Admin/Manager에게)
 */
export async function notifyCustomerNew(
  customerId: string,
  customerName: string,
  excludeMemberId?: string
): Promise<void> {
  try {
    // Admin/Manager 목록 조회
    const { data: members, error } = await supabase
      .from('team_members')
      .select('id, role')
      .in('role', ['Admin', 'Manager']);

    if (error || !members) {
      console.error('[notifyCustomerNew] Failed to fetch members:', error);
      return;
    }

    // 제외할 멤버 필터링
    const recipients = members
      .filter(m => m.id !== excludeMemberId)
      .map(m => m.id);

    if (recipients.length === 0) return;

    await createNotifications(recipients, {
      title: '신규 고객 접수',
      message: `${customerName} 고객이 접수되었습니다`,
      notificationType: 'customer_new',
      entityType: 'customer',
      entityId: customerId,
    });
  } catch (err) {
    console.error('[notifyCustomerNew] Error:', err);
  }
}

/**
 * 담당자 배정 알림 (배정된 Staff에게)
 */
export async function notifyAssignment(
  customerId: string,
  customerName: string,
  recipientMemberId: string,
  actorId?: string
): Promise<void> {
  // 본인에게 배정한 경우 알림 안 함
  if (recipientMemberId === actorId) return;

  try {
    await createNotification({
      recipientMemberId,
      title: '담당자 배정',
      message: `${customerName} 고객이 배정되었습니다`,
      notificationType: 'assignment',
      entityType: 'customer',
      entityId: customerId,
    });
  } catch (err) {
    console.error('[notifyAssignment] Error:', err);
  }
}

/**
 * 상태 변경 알림 (담당자에게, 본인 제외)
 */
export async function notifyStatusChange(
  customerId: string,
  customerName: string,
  oldStatus: string,
  newStatus: string,
  assignedMemberId: string | null | undefined,
  actorId?: string
): Promise<void> {
  // 담당자가 없거나 본인이 변경한 경우 알림 안 함
  if (!assignedMemberId || assignedMemberId === actorId) return;

  try {
    await createNotification({
      recipientMemberId: assignedMemberId,
      title: '상태 변경',
      message: `${customerName}: ${oldStatus} → ${newStatus}`,
      notificationType: 'status_change',
      entityType: 'customer',
      entityId: customerId,
    });
  } catch (err) {
    console.error('[notifyStatusChange] Error:', err);
  }
}

/**
 * 팀원 변경 알림 (Admin에게만)
 */
export async function notifyTeamChange(
  teamId: string,
  action: 'add' | 'delete',
  memberName: string,
  actorId?: string
): Promise<void> {
  try {
    // Admin 목록 조회 (팀 무관)
    const { data: admins, error } = await supabase
      .from('team_members')
      .select('id')
      .eq('role', 'Admin');

    if (error || !admins) {
      console.error('[notifyTeamChange] Failed to fetch admins:', error);
      return;
    }

    // 자신 제외
    const recipients = admins
      .filter(m => m.id !== actorId)
      .map(m => m.id);

    if (recipients.length === 0) return;

    await createNotifications(recipients, {
      title: action === 'add' ? '팀원 추가' : '팀원 삭제',
      message: `${memberName}님이 ${action === 'add' ? '추가' : '삭제'}되었습니다`,
      notificationType: 'team_change',
      entityType: 'team',
      entityId: teamId,
    });
  } catch (err) {
    console.error('[notifyTeamChange] Error:', err);
  }
}

/**
 * 공지사항 알림 (대상자에게)
 * targetType: 'all' | 'team' | 'role'
 */
export async function notifyNotice(
  noticeId: string,
  noticeTitle: string,
  targetType: 'all' | 'team' | 'role',
  targetId?: string,
  targetRole?: string,
  actorId?: string
): Promise<void> {
  try {
    let query = supabase.from('team_members').select('id');

    if (targetType === 'team' && targetId) {
      query = query.eq('team_id', targetId);
    } else if (targetType === 'role' && targetRole) {
      query = query.eq('role', targetRole);
    }
    // 'all'인 경우 필터 없음

    const { data: members, error } = await query;

    if (error || !members) {
      console.error('[notifyNotice] Failed to fetch members:', error);
      return;
    }

    // 자신 제외
    const recipients = members
      .filter(m => m.id !== actorId)
      .map(m => m.id);

    if (recipients.length === 0) return;

    await createNotifications(recipients, {
      title: '공지사항',
      message: noticeTitle,
      notificationType: 'notice',
      entityType: 'notice',
      entityId: noticeId,
    });
  } catch (err) {
    console.error('[notifyNotice] Error:', err);
  }
}
