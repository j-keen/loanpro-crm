import {
  Customer,
  CustomerCategory,
  CustomerStatus,
  Team,
  TeamMember,
  HistoryLog,
  Memo
} from '../types';

// Database row types (snake_case)
export interface DbCustomer {
  id: string;
  source: string;
  category: string;
  status: string;
  name: string;
  birth_date: string | null;
  phone: string;
  address: string | null;
  existing_loan_amount: number;
  credit_score: number;
  job_title: string | null;
  salary: number;
  employment_tenure: string | null;
  needed_amount: number;
  loan_purpose: string | null;
  has_overdue: boolean;
  has_license: boolean;
  has_insurance: boolean;
  has_credit_card: boolean;
  assigned_team_id: string | null;
  assigned_member_id: string | null;
  is_duplicate: boolean;
  original_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbTeam {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface DbTeamMember {
  id: string;
  name: string;
  role: 'Admin' | 'Manager' | 'Staff';
  team_id: string | null;
  email: string | null;
  auth_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbHistoryLog {
  id: string;
  customer_id: string;
  action: string;
  detail: string | null;
  agent_name: string;
  created_at: string;
}

export interface DbMemo {
  id: string;
  customer_id: string;
  content: string;
  author: string;
  created_at: string;
}

// Transform DB customer to App customer
export function dbToCustomer(
  db: DbCustomer,
  history: DbHistoryLog[] = [],
  memos: DbMemo[] = []
): Customer {
  return {
    id: db.id,
    source: db.source,
    category: db.category as CustomerCategory,
    status: db.status as CustomerStatus,
    name: db.name,
    birthDate: db.birth_date || '',
    phone: db.phone,
    address: db.address || '',
    existingLoanAmount: db.existing_loan_amount,
    creditScore: db.credit_score,
    jobTitle: db.job_title || '',
    salary: db.salary,
    employmentTenure: db.employment_tenure || '',
    neededAmount: db.needed_amount,
    loanPurpose: db.loan_purpose || '',
    hasOverdue: db.has_overdue,
    hasLicense: db.has_license,
    hasInsurance: db.has_insurance,
    hasCreditCard: db.has_credit_card,
    assignedTeamId: db.assigned_team_id || undefined,
    assignedMemberId: db.assigned_member_id || undefined,
    isDuplicate: db.is_duplicate,
    originalId: db.original_id || undefined,
    createdAt: db.created_at,
    updatedAt: db.updated_at,
    history: history.map(dbToHistoryLog),
    memos: memos.map(dbToMemo),
  };
}

// Transform App customer to DB customer (for insert/update)
export function customerToDb(customer: Customer): Omit<DbCustomer, 'id' | 'created_at' | 'updated_at'> {
  return {
    source: customer.source,
    category: customer.category,
    status: customer.status,
    name: customer.name,
    birth_date: customer.birthDate || null,
    phone: customer.phone,
    address: customer.address || null,
    existing_loan_amount: customer.existingLoanAmount,
    credit_score: customer.creditScore,
    job_title: customer.jobTitle || null,
    salary: customer.salary,
    employment_tenure: customer.employmentTenure || null,
    needed_amount: customer.neededAmount,
    loan_purpose: customer.loanPurpose || null,
    has_overdue: customer.hasOverdue,
    has_license: customer.hasLicense,
    has_insurance: customer.hasInsurance,
    has_credit_card: customer.hasCreditCard,
    assigned_team_id: customer.assignedTeamId || null,
    assigned_member_id: customer.assignedMemberId || null,
    is_duplicate: customer.isDuplicate,
    original_id: customer.originalId || null,
  };
}

// Transform DB team + members to App team
export function dbToTeam(db: DbTeam, members: DbTeamMember[] = []): Team {
  return {
    id: db.id,
    name: db.name,
    members: members
      .filter(m => m.team_id === db.id)
      .map(m => dbToTeamMember(m)),
  };
}

// Transform App team member to DB (for update)
export function teamMemberToDb(member: TeamMember): Omit<DbTeamMember, 'id' | 'created_at' | 'updated_at'> {
  return {
    name: member.name,
    role: member.role,
    team_id: member.teamId || null,
    email: member.email || null,
    auth_user_id: member.authUserId || null,
  };
}

// Transform DB team member to App team member
export function dbToTeamMember(db: DbTeamMember): TeamMember {
  return {
    id: db.id,
    name: db.name,
    role: db.role,
    teamId: db.team_id || '',
    email: db.email || undefined,
    authUserId: db.auth_user_id || undefined,
  };
}

// Transform DB history log to App history log
export function dbToHistoryLog(db: DbHistoryLog): HistoryLog {
  return {
    id: db.id,
    date: db.created_at,
    action: db.action,
    detail: db.detail || '',
    agentName: db.agent_name,
  };
}

// Transform DB memo to App memo
export function dbToMemo(db: DbMemo): Memo {
  return {
    id: db.id,
    date: db.created_at,
    content: db.content,
    author: db.author,
  };
}
