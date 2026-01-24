import {
  Customer,
  CustomerCategory,
  CustomerStatus,
  Team,
  TeamMember,
  HistoryLog,
  Memo,
  ActivityLog,
  ActivityActionType,
  ActivityCategory,
  ActivityEntityType,
  ActivityDetailJson,
  Notification,
  NotificationType,
  NotificationEntityType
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

// Activity Log types
export interface DbActivityLog {
  id: string;
  team_member_id: string | null;
  team_id: string | null;
  auth_user_id: string | null;
  action_type: string;
  action_category: string;
  entity_type: string | null;
  entity_id: string | null;
  entity_name: string | null;
  detail: string | null;
  detail_json: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  // 조인된 필드
  member_name?: string;
  team_name?: string;
}

// Transform DB activity log to App activity log
export function dbToActivityLog(db: DbActivityLog): ActivityLog {
  return {
    id: db.id,
    teamMemberId: db.team_member_id,
    teamId: db.team_id,
    authUserId: db.auth_user_id,
    actionType: db.action_type as ActivityActionType,
    actionCategory: db.action_category as ActivityCategory,
    entityType: db.entity_type as ActivityEntityType | null,
    entityId: db.entity_id,
    entityName: db.entity_name,
    detail: db.detail || '',
    detailJson: db.detail_json as ActivityDetailJson | null,
    ipAddress: db.ip_address,
    userAgent: db.user_agent,
    createdAt: db.created_at,
    memberName: db.member_name,
    teamName: db.team_name,
  };
}

// Transform App activity log to DB (for insert)
export function activityLogToDb(
  log: Omit<ActivityLog, 'id' | 'createdAt' | 'memberName' | 'teamName'>
): Omit<DbActivityLog, 'id' | 'created_at' | 'member_name' | 'team_name'> {
  return {
    team_member_id: log.teamMemberId,
    team_id: log.teamId,
    auth_user_id: log.authUserId,
    action_type: log.actionType,
    action_category: log.actionCategory,
    entity_type: log.entityType,
    entity_id: log.entityId,
    entity_name: log.entityName,
    detail: log.detail || null,
    detail_json: log.detailJson as Record<string, unknown> | null,
    ip_address: log.ipAddress,
    user_agent: log.userAgent,
  };
}

// Notification types
export interface DbNotification {
  id: string;
  recipient_member_id: string;
  title: string;
  message: string;
  notification_type: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

// Transform DB notification to App notification
export function dbToNotification(db: DbNotification): Notification {
  return {
    id: db.id,
    recipientMemberId: db.recipient_member_id,
    title: db.title,
    message: db.message,
    notificationType: db.notification_type as NotificationType,
    entityType: db.entity_type as NotificationEntityType | null,
    entityId: db.entity_id,
    isRead: db.is_read,
    readAt: db.read_at,
    createdAt: db.created_at,
  };
}

// Transform App notification to DB (for insert)
export function notificationToDb(
  notification: Omit<Notification, 'id' | 'isRead' | 'readAt' | 'createdAt'>
): Omit<DbNotification, 'id' | 'is_read' | 'read_at' | 'created_at'> {
  return {
    recipient_member_id: notification.recipientMemberId,
    title: notification.title,
    message: notification.message,
    notification_type: notification.notificationType,
    entity_type: notification.entityType,
    entity_id: notification.entityId,
  };
}
