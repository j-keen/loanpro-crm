import { useState, useEffect, useCallback } from 'react';
import { Team, TeamMember } from '../types';
import {
  fetchTeams,
  moveMember as moveMemberService,
  addMember as addMemberService,
  updateMember as updateMemberService,
  deleteMemberWithAuth as deleteMemberService,
  addTeam as addTeamService,
  deleteTeam as deleteTeamService,
} from '../services/teamService';

interface UseTeamsReturn {
  teams: Team[];
  loading: boolean;
  error: string | null;
  moveMember: (memberId: string, targetTeamId: string) => Promise<void>;
  addMember: (member: Omit<TeamMember, 'id'>) => Promise<TeamMember>;
  updateMember: (member: TeamMember) => Promise<void>;
  deleteMember: (memberId: string) => Promise<void>;
  addTeam: (name: string) => Promise<void>;
  deleteTeam: (teamId: string) => Promise<void>;
  refetch: () => Promise<void>;
}

export function useTeams(): UseTeamsReturn {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTeams = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchTeams();
      setTeams(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '팀 데이터를 불러오는데 실패했습니다');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  const moveMember = useCallback(async (memberId: string, targetTeamId: string): Promise<void> => {
    try {
      await moveMemberService(memberId, targetTeamId);
      // Update local state - 불변성 유지 패턴 사용
      setTeams(prevTeams => {
        let movedMember: TeamMember | undefined;

        // 1단계: 멤버를 찾아서 제거
        const teamsWithoutMember = prevTeams.map(team => {
          const memberIndex = team.members.findIndex(m => m.id === memberId);
          if (memberIndex !== -1) {
            movedMember = { ...team.members[memberIndex], teamId: targetTeamId };
            return {
              ...team,
              members: team.members.filter(m => m.id !== memberId)
            };
          }
          return team;
        });

        // 2단계: 타겟 팀에 멤버 추가
        if (movedMember) {
          return teamsWithoutMember.map(team =>
            team.id === targetTeamId
              ? { ...team, members: [...team.members, movedMember!] }
              : team
          );
        }

        return teamsWithoutMember;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '팀원 이동에 실패했습니다');
      throw err;
    }
  }, []);

  const addMember = useCallback(async (member: Omit<TeamMember, 'id'>): Promise<TeamMember> => {
    try {
      const newMember = await addMemberService(member);
      setTeams(prevTeams => {
        return prevTeams.map(team => {
          if (team.id === member.teamId) {
            return { ...team, members: [...team.members, newMember] };
          }
          return team;
        });
      });
      return newMember;  // 추가된 팀원 반환
    } catch (err) {
      setError(err instanceof Error ? err.message : '팀원 추가에 실패했습니다');
      throw err;
    }
  }, []);

  const updateMember = useCallback(async (member: TeamMember): Promise<void> => {
    try {
      const updated = await updateMemberService(member);
      setTeams(prevTeams => {
        return prevTeams.map(team => ({
          ...team,
          members: team.members.map(m => m.id === member.id ? updated : m),
        }));
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '팀원 정보 수정에 실패했습니다');
      throw err;
    }
  }, []);

  const deleteMember = useCallback(async (memberId: string): Promise<void> => {
    try {
      await deleteMemberService(memberId);
      setTeams(prevTeams => {
        return prevTeams.map(team => ({
          ...team,
          members: team.members.filter(m => m.id !== memberId),
        }));
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '팀원 삭제에 실패했습니다');
      throw err;
    }
  }, []);

  const addTeam = useCallback(async (name: string): Promise<Team> => {
    try {
      const newTeam = await addTeamService(name);
      setTeams(prevTeams => [...prevTeams, newTeam]);
      return newTeam;  // 추가된 팀 반환
    } catch (err) {
      setError(err instanceof Error ? err.message : '팀 추가에 실패했습니다');
      throw err;
    }
  }, []);

  const deleteTeam = useCallback(async (teamId: string): Promise<void> => {
    try {
      await deleteTeamService(teamId);
      setTeams(prevTeams => prevTeams.filter(t => t.id !== teamId));
    } catch (err) {
      setError(err instanceof Error ? err.message : '팀 삭제에 실패했습니다');
      throw err;
    }
  }, []);

  return {
    teams,
    loading,
    error,
    moveMember,
    addMember,
    updateMember,
    deleteMember,
    addTeam,
    deleteTeam,
    refetch: loadTeams,
  };
}
