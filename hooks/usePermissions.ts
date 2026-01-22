import { useCallback } from 'react';
import { useAuthContext } from '../context/AuthContext';
import { Permission } from '../types';
import {
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
  canManageTeam,
  canViewCustomer,
} from '../utils/permissions';

/**
 * 권한 체크를 위한 커스텀 훅
 * 현재 로그인한 사용자의 권한을 쉽게 확인할 수 있음
 */
export function usePermissions() {
  const { profile } = useAuthContext();

  const can = useCallback(
    (permission: Permission): boolean => {
      return hasPermission(profile, permission);
    },
    [profile]
  );

  const canAny = useCallback(
    (permissions: Permission[]): boolean => {
      return hasAnyPermission(profile, permissions);
    },
    [profile]
  );

  const canAll = useCallback(
    (permissions: Permission[]): boolean => {
      return hasAllPermissions(profile, permissions);
    },
    [profile]
  );

  const canManageTeamById = useCallback(
    (teamId: string): boolean => {
      return canManageTeam(profile, teamId);
    },
    [profile]
  );

  const canViewCustomerById = useCallback(
    (assignedMemberId?: string): boolean => {
      return canViewCustomer(profile, assignedMemberId);
    },
    [profile]
  );

  return {
    profile,
    can,
    canAny,
    canAll,
    canManageTeam: canManageTeamById,
    canViewCustomer: canViewCustomerById,
    isAdmin: profile?.role === 'Admin',
    isManager: profile?.role === 'Manager',
    isStaff: profile?.role === 'Staff',
  };
}
