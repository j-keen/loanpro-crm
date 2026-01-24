import { supabase } from '../lib/supabase';
import { Notice, NoticeRead, NoticePriority, NoticeTargetType } from '../types';

// DB 스네이크케이스 -> 앱 카멜케이스 변환
const transformNotice = (row: any): Notice => ({
  id: row.id,
  title: row.title,
  content: row.content,
  priority: row.priority as NoticePriority,
  isPinned: row.is_pinned,
  targetType: row.target_type as NoticeTargetType,
  targetId: row.target_id,
  targetRole: row.target_role,
  expiresAt: row.expires_at,
  expiresAtStart: row.expires_at_start,
  expiresAtEnd: row.expires_at_end,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  readCount: row.read_count,
  totalTargetCount: row.total_target_count,
  isRead: row.is_read,
  authorName: row.author_name,
});

// 앱 카멜케이스 -> DB 스네이크케이스 변환
const toDbNotice = (notice: Partial<Notice>): any => {
  const db: any = {};
  if (notice.title !== undefined) db.title = notice.title;
  if (notice.content !== undefined) db.content = notice.content;
  if (notice.priority !== undefined) db.priority = notice.priority;
  if (notice.isPinned !== undefined) db.is_pinned = notice.isPinned;
  if (notice.targetType !== undefined) db.target_type = notice.targetType;
  if (notice.targetId !== undefined) db.target_id = notice.targetId;
  if (notice.targetRole !== undefined) db.target_role = notice.targetRole;
  if (notice.expiresAt !== undefined) db.expires_at = notice.expiresAt;
  if (notice.expiresAtStart !== undefined) db.expires_at_start = notice.expiresAtStart;
  if (notice.expiresAtEnd !== undefined) db.expires_at_end = notice.expiresAtEnd;
  if (notice.createdBy !== undefined) db.created_by = notice.createdBy;
  return db;
};

// 공지사항 목록 조회
export async function fetchNotices(
  memberId: string,
  memberTeamId: string,
  memberRole: string,
  includeAll = false // true when viewing schedule list
): Promise<Notice[]> {
  // 기본 쿼리
  let query = supabase
    .from('notices')
    .select(`
      *,
      team_members!notices_created_by_fkey (name)
    `)
    .or(`target_type.eq.all,and(target_type.eq.team,target_id.eq.${memberTeamId}),and(target_type.eq.role,target_role.eq.${memberRole})`);

  // Unless includeAll is true, filter out expired notices
  if (!includeAll) {
    query = query.or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);
  }

  const { data, error } = await query
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[noticeService] fetchNotices error:', error);
    throw error;
  }

  // 읽음 여부 조회
  const noticeIds = (data || []).map(n => n.id);
  const { data: reads } = await supabase
    .from('notice_reads')
    .select('notice_id')
    .eq('member_id', memberId)
    .in('notice_id', noticeIds);

  const readNoticeIds = new Set((reads || []).map(r => r.notice_id));

  return (data || []).map(row => ({
    ...transformNotice(row),
    authorName: row.team_members?.name,
    isRead: readNoticeIds.has(row.id),
  }));
}

// 공지사항 상세 조회
export async function fetchNoticeById(noticeId: string): Promise<Notice | null> {
  const { data, error } = await supabase
    .from('notices')
    .select(`
      *,
      team_members!notices_created_by_fkey (name)
    `)
    .eq('id', noticeId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    console.error('[noticeService] fetchNoticeById error:', error);
    throw error;
  }

  return {
    ...transformNotice(data),
    authorName: data.team_members?.name,
  };
}

// 공지사항 생성
export async function createNotice(
  notice: Omit<Notice, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Notice> {
  const dbNotice = toDbNotice(notice);

  const { data, error } = await supabase
    .from('notices')
    .insert(dbNotice)
    .select()
    .single();

  if (error) {
    console.error('[noticeService] createNotice error:', error);
    throw error;
  }

  return transformNotice(data);
}

// 공지사항 수정
export async function updateNotice(
  noticeId: string,
  updates: Partial<Notice>
): Promise<Notice> {
  const dbUpdates = {
    ...toDbNotice(updates),
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('notices')
    .update(dbUpdates)
    .eq('id', noticeId)
    .select()
    .single();

  if (error) {
    console.error('[noticeService] updateNotice error:', error);
    throw error;
  }

  return transformNotice(data);
}

// 공지사항 삭제
export async function deleteNotice(noticeId: string): Promise<void> {
  const { error } = await supabase
    .from('notices')
    .delete()
    .eq('id', noticeId);

  if (error) {
    console.error('[noticeService] deleteNotice error:', error);
    throw error;
  }
}

// 공지 고정/해제
export async function toggleNoticePin(noticeId: string, isPinned: boolean): Promise<void> {
  const { error } = await supabase
    .from('notices')
    .update({ is_pinned: isPinned, updated_at: new Date().toISOString() })
    .eq('id', noticeId);

  if (error) {
    console.error('[noticeService] toggleNoticePin error:', error);
    throw error;
  }
}

// 공지 읽음 표시
export async function markNoticeAsRead(noticeId: string, memberId: string): Promise<void> {
  const { error } = await supabase
    .from('notice_reads')
    .upsert({
      notice_id: noticeId,
      member_id: memberId,
      read_at: new Date().toISOString(),
    }, {
      onConflict: 'notice_id,member_id',
    });

  if (error) {
    console.error('[noticeService] markNoticeAsRead error:', error);
    throw error;
  }
}

// 공지 읽음 현황 조회 (Admin/Manager용)
export async function fetchNoticeReads(noticeId: string): Promise<Array<{
  memberId: string;
  memberName: string;
  readAt: string;
}>> {
  const { data, error } = await supabase
    .from('notice_reads')
    .select(`
      member_id,
      read_at,
      team_members!notice_reads_member_id_fkey (name)
    `)
    .eq('notice_id', noticeId);

  if (error) {
    console.error('[noticeService] fetchNoticeReads error:', error);
    throw error;
  }

  return (data || []).map((row: any) => ({
    memberId: row.member_id,
    memberName: (row.team_members as { name: string } | null)?.name || '',
    readAt: row.read_at,
  }));
}

// Real‑time subscription helper using Supabase Realtime
export function subscribeNoticeUpdates(callback: (payload: any) => void) {
  const channel = supabase
    .channel('public:notice')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notices' }, payload => {
      callback(payload);
    })
    .subscribe();
  return channel;
}

// 미확인 긴급 공지 조회 (필수 확인용)
export async function fetchUnreadUrgentNotices(
  memberId: string,
  memberTeamId: string,
  memberRole: string
): Promise<Notice[]> {
  const notices = await fetchNotices(memberId, memberTeamId, memberRole);
  return notices.filter(n => n.priority === 'urgent' && !n.isRead);
}

