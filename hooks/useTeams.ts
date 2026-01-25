import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { Team, TeamMember } from '../types';
import {
  fetchTeams,
  moveMember as moveMemberService,
  addMember as addMemberService,
  updateMember as updateMemberService,
  deleteMemberWithAuth as deleteMemberService,
  addTeam as addTeamService,
  deleteTeam as deleteTeamService,
  subscribeTeamUpdates,
  subscribeMemberUpdates,
} from '../services/teamService';

interface UseTeamsOptions {
  enableRealtime?: boolean;
}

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

export function useTeams(options: UseTeamsOptions = {}): UseTeamsReturn {
  const { enableRealtime = true } = options;

  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refs for Realtime handling
  const mountedRef = useRef(true);
  const fetchingRef = useRef(false);
  const recentMutationsRef = useRef<Set<string>>(new Set());
  const MUTATION_DEBOUNCE_MS = 2000;

  // Track recent mutations to avoid duplicate refetch
  const trackMutation = useCallback((id: string) => {
    recentMutationsRef.current.add(id);
    setTimeout(() => {
      recentMutationsRef.current.delete(id);
    }, MUTATION_DEBOUNCE_MS);
  }, []);

  const loadTeams = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;

    try {
      setLoading(true);
      setError(null);
      const data = await fetchTeams();
      if (mountedRef.current) {
        setTeams(data);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : '팀 데이터를 불러오는데 실패했습니다');
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        fetchingRef.current = false;
      }
    }
  }, []);

  // Initial load + cleanup
  useEffect(() => {
    mountedRef.current = true;
    loadTeams();

    return () => {
      mountedRef.current = false;
    };
  }, [loadTeams]);

  // Realtime subscription (teams + team_members)
  useEffect(() => {
    if (!enableRealtime) return;

    const handleRealtimeEvent = (tableName: string, entityId: string | undefined) => {
      console.log(`[useTeams] Realtime ${tableName} event`);

      // Skip own mutations
      if (entityId && recentMutationsRef.current.has(entityId)) {
        console.log(`[useTeams] Skipping own mutation:`, entityId);
        return;
      }

      // Refetch on change
      if (mountedRef.current && !fetchingRef.current) {
        loadTeams();
      }
    };

    const teamChannel = subscribeTeamUpdates((payload) => {
      const entityId = payload.new?.id || payload.old?.id;
      handleRealtimeEvent('teams', entityId);
    });

    const memberChannel = subscribeMemberUpdates((payload) => {
      const entityId = payload.new?.id || payload.old?.id;
      handleRealtimeEvent('team_members', entityId);
    });

    return () => {
      supabase.removeChannel(teamChannel);
      supabase.removeChannel(memberChannel);
    };
  }, [enableRealtime, loadTeams]);

  const moveMember = useCallback(async (memberId: string, targetTeamId: string): Promise<void> => {
    try {
      trackMutation(memberId);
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
  }, [trackMutation]);

  const addMember = useCallback(async (member: Omit<TeamMember, 'id'>): Promise<TeamMember> => {
    try {
      const newMember = await addMemberService(member);
      trackMutation(newMember.id);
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
  }, [trackMutation]);

  const updateMember = useCallback(async (member: TeamMember): Promise<void> => {
    try {
      trackMutation(member.id);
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
  }, [trackMutation]);

  const deleteMember = useCallback(async (memberId: string): Promise<void> => {
    try {
      trackMutation(memberId);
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
  }, [trackMutation]);

  const addTeam = useCallback(async (name: string): Promise<Team> => {
    try {
      const newTeam = await addTeamService(name);
      trackMutation(newTeam.id);
      setTeams(prevTeams => [...prevTeams, newTeam]);
      return newTeam;  // 추가된 팀 반환
    } catch (err) {
      setError(err instanceof Error ? err.message : '팀 추가에 실패했습니다');
      throw err;
    }
  }, [trackMutation]);

  const deleteTeam = useCallback(async (teamId: string): Promise<void> => {
    try {
      trackMutation(teamId);
      await deleteTeamService(teamId);
      setTeams(prevTeams => prevTeams.filter(t => t.id !== teamId));
    } catch (err) {
      setError(err instanceof Error ? err.message : '팀 삭제에 실패했습니다');
      throw err;
    }
  }, [trackMutation]);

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
