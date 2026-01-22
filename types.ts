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
