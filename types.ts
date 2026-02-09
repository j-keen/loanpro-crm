export enum CustomerCategory {
  New = '신규고객',
  Existing = '기존고객',
  Blacklist = '사고자(블랙)',
  VIP = 'VIP'
}

export enum CustomerStatus {
  Potential = '가망고객',
  InProgress = '진행중',
  Completed = '완료',
  Redial = '재통화',
  Missed = '부재',
  Cancelled = '취소'
}

export interface Customer {
  id: string;
  source: string; // 접수처
  category: CustomerCategory;
  status: CustomerStatus;
  name: string;
  birthDate: string;
  phone: string;
  address: string;

  // Financial Data
  existingLoanAmount: number;
  creditScore: number;
  jobTitle: string;
  salary: number;
  employmentTenure: string; // 재직기간
  neededAmount: number;
  loanPurpose: string;

  // Flags
  hasOverdue: boolean;
  hasLicense: boolean;
  hasInsurance: boolean;
  hasCreditCard: boolean;

  // Metadata
  createdAt: string; // ISO String
  updatedAt: string;
  assignedTeamId?: string;
  assignedMemberId?: string;

  // History & Memos
  history: HistoryLog[];
  memos: Memo[];

  // Duplicate Handling
  isDuplicate: boolean;
  originalId?: string; // If duplicate, link to original
}

export interface HistoryLog {
  id: string;
  date: string;
  action: string;
  detail: string;
  agentName: string;
}

export interface Memo {
  id: string;
  date: string;
  content: string;
  author: string;
}

export interface Team {
  id: string;
  name: string;
  members: TeamMember[];
}

export interface TeamMember {
  id: string;
  name: string;
  role: 'Admin' | 'Manager' | 'Staff';
  teamId: string;
  // 인증 관련 필드
  email?: string;          // 로그인 이메일
  authUserId?: string;     // Supabase Auth user ID
}

export type DateFilterType = 'today' | 'week' | 'month' | 'prevMonth' | 'all' | 'custom';

export interface LandingTemplate {
  id: string;
  name: string;           // 템플릿 이름 (예: "1팀 기본", "여름 프로모션")
  source: string;         // URL param: source
  title: string;          // URL param: title
  description: string;    // URL param: desc
  teamId?: string;        // 연결된 팀 (선택)
  // 테마 색상
  themeColor?: string;        // 프리셋 key (blue, emerald 등) 또는 'custom'
  customColor?: string;       // 커스텀일 때 hex 값 (예: #3b82f6)
  // 완료 모달 커스터마이징
  successTitle?: string;      // 접수 성공 모달 제목
  successMessage?: string;    // 접수 성공 모달 메시지
  duplicateTitle?: string;    // 중복 접수 모달 제목
  duplicateMessage?: string;  // 중복 접수 모달 메시지
  createdAt: string;
  updatedAt: string;
}

// RBAC 권한 타입
export type Permission =
  | 'customer:view-all'      // 전체 고객 조회
  | 'customer:view-own'      // 본인 담당 고객만 조회
  | 'customer:delete'        // 고객 삭제
  | 'customer:assign'        // 담당자 변경
  | 'team:view-all'          // 모든 팀 조회
  | 'team:view-own'          // 본인 팀만 조회
  | 'team:manage'            // 팀 추가/삭제
  | 'member:create'          // 팀원 추가
  | 'member:edit'            // 팀원 수정
  | 'member:delete'          // 팀원 삭제
  | 'landing:manage'         // 랜딩 페이지 관리
  | 'admin:access';          // 관리자 도구 접근

// 색상 설정 타입 (분류/상태별 커스텀 색상)
export interface ColorValue {
  bg: string;    // 배경색 (hex: #ffffff)
  text: string;  // 텍스트색 (hex: #000000)
}

export interface UserColorSettings {
  id: string;
  authUserId: string;
  categoryColors: Record<string, ColorValue>;  // CustomerCategory 값 → 색상
  statusColors: Record<string, ColorValue>;    // CustomerStatus 값 → 색상
  createdAt?: string;
  updatedAt?: string;
}

// 사이트 브랜딩 설정
export interface SiteBranding {
  siteName: string;           // 헤더에 표시되는 사이트명
  pageTitle: string;          // 브라우저 탭 제목
  logoUrl: string | null;     // 로고 이미지 URL
  faviconUrl: string | null;  // 파비콘 URL
  loginTitle?: string;        // 로그인 화면 제목
  loginSubtitle?: string;     // 로그인 화면 부제목
}

// 공지사항 타입
export type NoticePriority = 'normal' | 'important' | 'urgent';
export type NoticeTargetType = 'all' | 'team' | 'role';

export interface Notice {
  id: string;
  title: string;
  content?: string;
  priority: NoticePriority;
  isPinned: boolean;
  targetType: NoticeTargetType;
  targetId?: string;       // team_id if targetType='team'
  targetRole?: string;     // role if targetType='role'
  expiresAt?: string;
  expiresAtStart?: string; // optional start of validity period
  expiresAtEnd?: string;   // optional end of validity period
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  // 읽음 현황 (조회 시 조인)
  readCount?: number;
  totalTargetCount?: number;
  isRead?: boolean;        // 현재 사용자가 읽었는지
  authorName?: string;     // 작성자 이름 (조인)
}

export interface NoticeRead {
  id: string;
  noticeId: string;
  memberId: string;
  readAt: string;
}

// 로그인 이력 타입
export interface LoginHistoryRecord {
  id: string;
  user_id: string;
  ip_address: string;
  user_agent: string;
  country: string | null;
  city: string | null;
  logged_in_at: string;
  created_at: string;
}

// User Agent 파싱 결과 타입
export interface ParsedUserAgent {
  browser: string;
  os: string;
  device: 'desktop' | 'mobile' | 'tablet';
}

// 로그인 이력 날짜 필터 타입
export type LoginHistoryDateFilter = 'today' | 'week' | 'month' | 'all';

// 활동 로그 타입
export type ActivityActionType =
  | 'login'
  | 'logout'
  | 'customer_create'
  | 'customer_update'
  | 'customer_delete'
  | 'status_change'
  | 'assignment_change'
  | 'memo_add'
  | 'memo_update'
  | 'memo_delete'
  | 'team_create'
  | 'member_create'
  | 'member_delete'
  | 'landing_submission';

export type ActivityCategory = 'auth' | 'customer' | 'team' | 'system';
export type ActivityEntityType = 'customer' | 'team_member' | 'team' | 'landing_template';

export interface ActivityLog {
  id: string;
  teamMemberId: string | null;
  teamId: string | null;
  authUserId: string | null;
  actionType: ActivityActionType;
  actionCategory: ActivityCategory;
  entityType: ActivityEntityType | null;
  entityId: string | null;
  entityName: string | null;
  detail: string;
  detailJson: ActivityDetailJson | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  // 조인된 필드 (표시용)
  memberName?: string;
  teamName?: string;
}

export interface ActivityDetailJson {
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  changedFields?: string[];
  // 팀/팀원 관련 추가 필드
  teamName?: string;
  memberName?: string;
  memberRole?: string;
  // 랜딩 접수 관련 필드
  source?: string;
  isDuplicate?: boolean;
}

// 알림 타입
export type NotificationType =
  | 'customer_new'      // 신규 고객 접수
  | 'assignment'        // 담당자 배정
  | 'status_change'     // 상태 변경
  | 'team_change'       // 팀원 추가/삭제
  | 'notice';           // 공지사항

export type NotificationEntityType = 'customer' | 'notice' | 'team';

export interface Notification {
  id: string;
  recipientMemberId: string;
  title: string;
  message: string;
  notificationType: NotificationType;
  entityType: NotificationEntityType | null;
  entityId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}
