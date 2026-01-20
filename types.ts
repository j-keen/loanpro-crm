export enum CustomerCategory {
  New = '신규고객',
  Existing = '기존고객',
  Blacklist = '사고자(블랙)',
  VIP = 'VIP',
  Receipt = '접수'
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
}

export type DateFilterType = 'today' | 'week' | 'month' | 'prevMonth' | 'all' | 'custom';
