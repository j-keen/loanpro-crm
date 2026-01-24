import { supabase } from '../lib/supabase';
import {
  ActivityLog,
  ActivityActionType,
  ActivityCategory,
  ActivityEntityType,
  ActivityDetailJson,
  TeamMember,
  Customer
} from '../types';
import { dbToActivityLog, activityLogToDb, DbActivityLog } from './transformers';
import { getRoleLabel } from '../utils/permissions';
import {
  notifyAssignment,
  notifyStatusChange,
  notifyTeamChange,
} from './notificationService';

export interface FetchActivityLogsOptions {
  limit?: number;
  offset?: number;
  actionTypes?: ActivityActionType[];
  actionCategories?: ActivityCategory[];
}

/**
 * 활동 로그 목록 조회 (RLS에 의해 권한별 필터링 자동 적용)
 */
export async function fetchActivityLogs(
  options: FetchActivityLogsOptions = {}
): Promise<ActivityLog[]> {
  const { limit = 50, offset = 0, actionTypes, actionCategories } = options;

  let query = supabase
    .from('activity_logs')
    .select(`
      *,
      team_members!activity_logs_team_member_id_fkey (name),
      teams!activity_logs_team_id_fkey (name)
    `)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (actionTypes && actionTypes.length > 0) {
    query = query.in('action_type', actionTypes);
  }

  if (actionCategories && actionCategories.length > 0) {
    query = query.in('action_category', actionCategories);
  }

  const { data, error } = await query;

  if (error) {
    console.error('[ActivityLog] Fetch error:', error);
    throw error;
  }

  // 조인된 데이터 변환
  return (data || []).map((row: DbActivityLog & {
    team_members?: { name: string } | null;
    teams?: { name: string } | null;
  }) => {
    const dbLog: DbActivityLog = {
      ...row,
      member_name: row.team_members?.name,
      team_name: row.teams?.name,
    };
    return dbToActivityLog(dbLog);
  });
}

/**
 * 활동 로그 추가
 */
export async function addActivityLog(
  log: Omit<ActivityLog, 'id' | 'createdAt' | 'memberName' | 'teamName'>
): Promise<void> {
  const dbLog = activityLogToDb(log);

  const { error } = await supabase
    .from('activity_logs')
    .insert(dbLog);

  if (error) {
    console.error('[ActivityLog] Insert error:', error);
    throw error;
  }
}

/**
 * 로그인 활동 기록
 */
export async function logLogin(
  profile: TeamMember,
  authUserId: string,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  await addActivityLog({
    teamMemberId: profile.id,
    teamId: profile.teamId,
    authUserId: authUserId,
    actionType: 'login',
    actionCategory: 'auth',
    entityType: null,
    entityId: null,
    entityName: null,
    detail: '로그인',
    detailJson: null,
    ipAddress: ipAddress || null,
    userAgent: userAgent || null,
  });
}

/**
 * 로그아웃 활동 기록
 */
export async function logLogout(
  profile: TeamMember,
  authUserId: string
): Promise<void> {
  await addActivityLog({
    teamMemberId: profile.id,
    teamId: profile.teamId,
    authUserId: authUserId,
    actionType: 'logout',
    actionCategory: 'auth',
    entityType: null,
    entityId: null,
    entityName: null,
    detail: '로그아웃',
    detailJson: null,
    ipAddress: null,
    userAgent: null,
  });
}

/**
 * 고객 생성 활동 기록
 */
export async function logCustomerCreate(
  profile: TeamMember,
  customer: Customer
): Promise<void> {
  await addActivityLog({
    teamMemberId: profile.id,
    teamId: profile.teamId,
    authUserId: profile.authUserId || null,
    actionType: 'customer_create',
    actionCategory: 'customer',
    entityType: 'customer',
    entityId: customer.id,
    entityName: customer.name,
    detail: `고객 등록: ${customer.name}`,
    detailJson: null,
    ipAddress: null,
    userAgent: null,
  });

  // 알림은 customerService.addCustomer에서 처리 (중복 방지)
}

/**
 * 고객 정보 변경 활동 기록
 */
export async function logCustomerUpdate(
  profile: TeamMember,
  customer: Customer,
  changes: string[],
  before?: Record<string, unknown>,
  after?: Record<string, unknown>
): Promise<void> {
  const detailJson: ActivityDetailJson | null = (before || after) ? {
    before,
    after,
    changedFields: changes,
  } : null;

  await addActivityLog({
    teamMemberId: profile.id,
    teamId: profile.teamId,
    authUserId: profile.authUserId || null,
    actionType: 'customer_update',
    actionCategory: 'customer',
    entityType: 'customer',
    entityId: customer.id,
    entityName: customer.name,
    detail: `고객 정보 수정: ${changes.join(', ')}`,
    detailJson,
    ipAddress: null,
    userAgent: null,
  });
}

/**
 * 고객 상태 변경 활동 기록
 */
export async function logStatusChange(
  profile: TeamMember,
  customer: Customer,
  oldStatus: string,
  newStatus: string
): Promise<void> {
  await addActivityLog({
    teamMemberId: profile.id,
    teamId: profile.teamId,
    authUserId: profile.authUserId || null,
    actionType: 'status_change',
    actionCategory: 'customer',
    entityType: 'customer',
    entityId: customer.id,
    entityName: customer.name,
    detail: `상태 변경: ${oldStatus} → ${newStatus}`,
    detailJson: {
      before: { status: oldStatus },
      after: { status: newStatus },
      changedFields: ['status'],
    },
    ipAddress: null,
    userAgent: null,
  });

  // 상태 변경 알림 (담당자에게, 본인 제외)
  notifyStatusChange(
    customer.id,
    customer.name,
    oldStatus,
    newStatus,
    customer.assignedMemberId,
    profile.id
  );
}

/**
 * 담당자 변경 활동 기록
 */
export async function logAssignmentChange(
  profile: TeamMember,
  customer: Customer,
  oldAssigneeName: string | null,
  newAssigneeName: string | null,
  newAssigneeMemberId?: string | null
): Promise<void> {
  const detail = oldAssigneeName && newAssigneeName
    ? `담당자 변경: ${oldAssigneeName} → ${newAssigneeName}`
    : newAssigneeName
    ? `담당자 지정: ${newAssigneeName}`
    : `담당자 해제: ${oldAssigneeName}`;

  await addActivityLog({
    teamMemberId: profile.id,
    teamId: profile.teamId,
    authUserId: profile.authUserId || null,
    actionType: 'assignment_change',
    actionCategory: 'customer',
    entityType: 'customer',
    entityId: customer.id,
    entityName: customer.name,
    detail,
    detailJson: {
      before: { assignee: oldAssigneeName },
      after: { assignee: newAssigneeName },
      changedFields: ['assignee'],
    },
    ipAddress: null,
    userAgent: null,
  });

  // 담당자 배정 알림 (배정된 Staff에게)
  if (newAssigneeMemberId) {
    notifyAssignment(customer.id, customer.name, newAssigneeMemberId, profile.id);
  }
}

/**
 * 메모 추가 활동 기록
 */
export async function logMemoAdd(
  profile: TeamMember,
  customer: Customer,
  memoContent: string
): Promise<void> {
  await addActivityLog({
    teamMemberId: profile.id,
    teamId: profile.teamId,
    authUserId: profile.authUserId || null,
    actionType: 'memo_add',
    actionCategory: 'customer',
    entityType: 'customer',
    entityId: customer.id,
    entityName: customer.name,
    detail: `메모 추가: ${memoContent.substring(0, 50)}${memoContent.length > 50 ? '...' : ''}`,
    detailJson: null,
    ipAddress: null,
    userAgent: null,
  });
}

/**
 * 고객 삭제 활동 기록
 */
export async function logCustomerDelete(
  profile: TeamMember,
  customerId: string,
  customerName: string
): Promise<void> {
  await addActivityLog({
    teamMemberId: profile.id,
    teamId: profile.teamId,
    authUserId: profile.authUserId || null,
    actionType: 'customer_delete',
    actionCategory: 'customer',
    entityType: 'customer',
    entityId: customerId,
    entityName: customerName,
    detail: `고객 삭제: ${customerName}`,
    detailJson: null,
    ipAddress: null,
    userAgent: null,
  });
}

/**
 * 랜딩페이지 접수 활동 기록 (비로그인 사용자)
 */
export async function logLandingSubmission(
  customer: Customer,
  isDuplicate: boolean = false
): Promise<void> {
  await addActivityLog({
    teamMemberId: null,  // 비로그인 (랜딩페이지)
    teamId: null,
    authUserId: null,
    actionType: 'landing_submission',
    actionCategory: 'customer',
    entityType: 'customer',
    entityId: customer.id,
    entityName: customer.phone,  // 이름은 비어있으므로 전화번호 사용
    detail: `${customer.phone} (${customer.source || '직접'})${isDuplicate ? ' - 중복' : ''}`,
    detailJson: {
      source: customer.source,
      isDuplicate,
    },
    ipAddress: null,
    userAgent: null,
  });
}

/**
 * 변경된 필드 계산 (한국어 필드명 반환)
 */
export function calculateChanges(
  original: Customer,
  updated: Customer
): string[] {
  const fieldLabels: Record<string, string> = {
    name: '이름',
    phone: '연락처',
    birthDate: '생년월일',
    address: '주소',
    category: '분류',
    status: '상태',
    source: '접수처',
    existingLoanAmount: '기존 대출금',
    creditScore: '신용점수',
    jobTitle: '직업',
    salary: '연봉',
    employmentTenure: '재직기간',
    neededAmount: '필요금액',
    loanPurpose: '대출목적',
    hasOverdue: '연체여부',
    hasLicense: '면허여부',
    hasInsurance: '보험여부',
    hasCreditCard: '신용카드여부',
    assignedTeamId: '담당팀',
    assignedMemberId: '담당자',
  };

  const changes: string[] = [];

  for (const key of Object.keys(fieldLabels)) {
    const originalValue = original[key as keyof Customer];
    const updatedValue = updated[key as keyof Customer];

    if (originalValue !== updatedValue) {
      changes.push(fieldLabels[key]);
    }
  }

  return changes;
}

/**
 * 팀 생성 활동 기록
 */
export async function logTeamCreate(
  profile: TeamMember,
  teamName: string,
  teamId: string
): Promise<void> {
  await addActivityLog({
    teamMemberId: profile.id,
    teamId: profile.teamId,
    authUserId: profile.authUserId || null,
    actionType: 'team_create',
    actionCategory: 'team',
    entityType: 'team',
    entityId: teamId,
    entityName: teamName,
    detail: `팀 생성: ${teamName}`,
    detailJson: { teamName },
    ipAddress: null,
    userAgent: null,
  });
}

/**
 * 팀원 생성 활동 기록
 */
export async function logMemberCreate(
  profile: TeamMember,
  newMember: TeamMember,
  teamName: string
): Promise<void> {
  await addActivityLog({
    teamMemberId: profile.id,
    teamId: profile.teamId,
    authUserId: profile.authUserId || null,
    actionType: 'member_create',
    actionCategory: 'team',
    entityType: 'team_member',
    entityId: newMember.id,
    entityName: newMember.name,
    detail: `팀원 추가: ${newMember.name} (${getRoleLabel(newMember.role)}) - ${teamName}`,
    detailJson: {
      memberName: newMember.name,
      memberRole: newMember.role,
      teamName: teamName,
    },
    ipAddress: null,
    userAgent: null,
  });

  // 팀원 추가 알림 (해당 팀 Manager에게)
  if (newMember.teamId) {
    notifyTeamChange(newMember.teamId, 'add', newMember.name, profile.id);
  }
}

/**
 * 팀원 삭제 활동 기록
 */
export async function logMemberDelete(
  profile: TeamMember,
  deletedMemberName: string,
  deletedMemberRole: string,
  teamName: string,
  teamId?: string
): Promise<void> {
  await addActivityLog({
    teamMemberId: profile.id,
    teamId: profile.teamId,
    authUserId: profile.authUserId || null,
    actionType: 'member_delete',
    actionCategory: 'team',
    entityType: 'team_member',
    entityId: null,
    entityName: deletedMemberName,
    detail: `팀원 삭제: ${deletedMemberName} (${getRoleLabel(deletedMemberRole as 'Admin' | 'Manager' | 'Staff')}) - ${teamName}`,
    detailJson: {
      memberName: deletedMemberName,
      memberRole: deletedMemberRole,
      teamName: teamName,
    },
    ipAddress: null,
    userAgent: null,
  });

  // 팀원 삭제 알림 (해당 팀 Manager에게)
  if (teamId) {
    notifyTeamChange(teamId, 'delete', deletedMemberName, profile.id);
  }
}
