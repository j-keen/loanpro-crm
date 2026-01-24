import { TeamMember, Permission } from '../types';

// 역할별 권한 매핑
const ROLE_PERMISSIONS: Record<'Admin' | 'Manager' | 'Staff', Permission[]> = {
  Admin: [
    'customer:view-all',
    'customer:delete',
    'customer:assign',
    'team:view-all',
    'team:manage',
    'member:create',
    'member:edit',
    'member:delete',
    'landing:manage',
    'admin:access',
  ],
  Manager: [
    'customer:view-all',  // 실제로는 App.tsx에서 자기 팀만 필터링됨
    'customer:assign',
    'team:view-own',
    'member:create',  // 본인 팀에 Staff만 추가 가능
    'member:edit',
    'member:delete',
    'landing:manage',
  ],
  Staff: [
    'customer:view-own',
  ],
};

/**
 * 특정 프로필이 특정 권한을 가지고 있는지 확인
 */
export function hasPermission(profile: TeamMember | null, permission: Permission): boolean {
  if (!profile) return false;
  return ROLE_PERMISSIONS[profile.role]?.includes(permission) ?? false;
}

/**
 * 특정 프로필이 여러 권한 중 하나라도 가지고 있는지 확인
 */
export function hasAnyPermission(profile: TeamMember | null, permissions: Permission[]): boolean {
  if (!profile) return false;
  return permissions.some(permission => hasPermission(profile, permission));
}

/**
 * 특정 프로필이 모든 권한을 가지고 있는지 확인
 */
export function hasAllPermissions(profile: TeamMember | null, permissions: Permission[]): boolean {
  if (!profile) return false;
  return permissions.every(permission => hasPermission(profile, permission));
}

/**
 * Manager가 특정 팀에 대한 권한이 있는지 확인
 * (Manager는 본인 팀에 대해서만 member:edit, member:delete 권한 행사 가능)
 */
export function canManageTeam(profile: TeamMember | null, targetTeamId: string): boolean {
  if (!profile) return false;
  if (profile.role === 'Admin') return true;
  if (profile.role === 'Manager') return profile.teamId === targetTeamId;
  return false;
}

/**
 * 고객을 볼 수 있는지 확인 (Staff는 본인 담당만)
 */
export function canViewCustomer(
  profile: TeamMember | null,
  customerAssignedMemberId?: string
): boolean {
  if (!profile) return false;
  if (hasPermission(profile, 'customer:view-all')) return true;
  if (hasPermission(profile, 'customer:view-own')) {
    return customerAssignedMemberId === profile.id;
  }
  return false;
}

/**
 * 역할에 따른 UI 표시용 레이블 반환
 */
export function getRoleLabel(role: 'Admin' | 'Manager' | 'Staff'): string {
  switch (role) {
    case 'Admin':
      return '관리자';
    case 'Manager':
      return '실장/팀장';
    case 'Staff':
      return '팀원';
    default:
      return role;
  }
}

/**
 * 역할에 따른 권한 설명 반환
 */
export function getRoleDescription(role: 'Admin' | 'Manager' | 'Staff'): string {
  switch (role) {
    case 'Admin':
      return '모든 기능 사용 가능';
    case 'Manager':
      return '본인 팀 관리, 자기 팀 고객만 조회';
    case 'Staff':
      return '본인 담당 고객만 조회';
    default:
      return '';
  }
}

/**
 * 팀원 생성 권한 확인
 * Admin: 모든 팀, 모든 역할 생성 가능
 * Manager: 본인 팀에 Staff만 생성 가능
 */
export function canCreateMember(
  profile: TeamMember | null,
  targetTeamId: string,
  targetRole: 'Admin' | 'Manager' | 'Staff'
): boolean {
  if (!profile) return false;
  if (profile.role === 'Admin') return true;
  if (profile.role === 'Manager') {
    return profile.teamId === targetTeamId && targetRole === 'Staff';
  }
  return false;
}
