import { supabase } from '../lib/supabase';
import { Team, TeamMember } from '../types';
import { DbTeam, DbTeamMember, dbToTeam, dbToTeamMember } from './transformers';
import { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';

export interface TeamRealtimePayload {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new: DbTeam | null;
  old: { id: string } | null;
}

export interface MemberRealtimePayload {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new: DbTeamMember | null;
  old: { id: string } | null;
}

// Subscribe to teams table changes
export function subscribeTeamUpdates(
  callback: (payload: TeamRealtimePayload) => void
): RealtimeChannel {
  return supabase
    .channel('public:teams')
    .on(
      'postgres_changes' as never,
      { event: '*', schema: 'public', table: 'teams' },
      (payload: RealtimePostgresChangesPayload<DbTeam>) => {
        callback({
          eventType: payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE',
          new: payload.new as DbTeam | null,
          old: payload.old as { id: string } | null,
        });
      }
    )
    .subscribe();
}

// Subscribe to team_members table changes
export function subscribeMemberUpdates(
  callback: (payload: MemberRealtimePayload) => void
): RealtimeChannel {
  return supabase
    .channel('public:team_members')
    .on(
      'postgres_changes' as never,
      { event: '*', schema: 'public', table: 'team_members' },
      (payload: RealtimePostgresChangesPayload<DbTeamMember>) => {
        callback({
          eventType: payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE',
          new: payload.new as DbTeamMember | null,
          old: payload.old as { id: string } | null,
        });
      }
    )
    .subscribe();
}

// Fetch all teams with their members
export async function fetchTeams(): Promise<Team[]> {
  const [{ data: teams, error: teamsError }, { data: members, error: membersError }] = await Promise.all([
    supabase.from('teams').select('*').order('name'),
    supabase.from('team_members').select('*').order('name'),
  ]);

  if (teamsError) throw teamsError;
  if (membersError) throw membersError;

  return (teams || []).map((t: DbTeam) => dbToTeam(t, members || []));
}

// Move a team member to a different team
export async function moveMember(memberId: string, targetTeamId: string): Promise<TeamMember> {
  const { data, error } = await supabase
    .from('team_members')
    .update({ team_id: targetTeamId })
    .eq('id', memberId)
    .select()
    .single();

  if (error) throw error;

  return dbToTeamMember(data);
}

// Add a new team member
export async function addMember(member: Omit<TeamMember, 'id'>): Promise<TeamMember> {
  const { data, error } = await supabase
    .from('team_members')
    .insert({
      name: member.name,
      role: member.role,
      team_id: member.teamId || null,
    })
    .select()
    .single();

  if (error) throw error;

  return dbToTeamMember(data);
}

// Update a team member
export async function updateMember(member: TeamMember): Promise<TeamMember> {
  const { data, error } = await supabase
    .from('team_members')
    .update({
      name: member.name,
      role: member.role,
      team_id: member.teamId || null,
    })
    .eq('id', member.id)
    .select()
    .single();

  if (error) throw error;

  return dbToTeamMember(data);
}

// Delete a team member (DB only - use deleteMemberWithAuth for full deletion)
export async function deleteMember(memberId: string): Promise<void> {
  const { error } = await supabase
    .from('team_members')
    .delete()
    .eq('id', memberId);

  if (error) throw error;
}

// Delete a team member with Auth account (Edge Function 사용)
export async function deleteMemberWithAuth(memberId: string): Promise<{ deletedAuthUser: boolean }> {
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-team-member-auth`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY
      },
      body: JSON.stringify({ memberId })
    }
  );

  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Edge Function 호출 실패');

  return { deletedAuthUser: data.deletedAuthUser };
}

// Add a new team
export async function addTeam(name: string): Promise<Team> {
  const { data, error } = await supabase
    .from('teams')
    .insert({ name })
    .select()
    .single();

  if (error) throw error;

  return dbToTeam(data, []);
}

// Delete a team
export async function deleteTeam(teamId: string): Promise<void> {
  const { error } = await supabase
    .from('teams')
    .delete()
    .eq('id', teamId);

  if (error) throw error;
}

// 임시 비밀번호 생성 (헷갈리는 문자 제외: 0, O, l, 1, I) - 비밀번호 초기화 시 사용
function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: 8 }, () =>
    chars.charAt(Math.floor(Math.random() * chars.length))
  ).join('');
}

// 비밀번호 패딩 함수 (Supabase 6자 최소 요구사항 충족)
function padPassword(password: string): string {
  return password.length < 6 ? `${password}!!` : password;
}

// 팀원 계정 생성 (ID/비밀번호 직접 입력 방식)
export async function createMemberCredentials(
  memberId: string,
  loginId: string,
  password: string
): Promise<{ loginId: string; password: string }> {
  console.log('[DEBUG] createMemberCredentials called');
  console.log('[DEBUG] memberId:', memberId, '| type:', typeof memberId, '| length:', memberId?.length);
  console.log('[DEBUG] loginId:', loginId, '| type:', typeof loginId);
  console.log('[DEBUG] password length:', password?.length);

  // ID 검증 (영문/숫자 2-20자)
  if (!/^[a-zA-Z0-9]{2,20}$/.test(loginId)) {
    throw new Error('ID는 영문/숫자 2-20자여야 합니다.');
  }
  // 비밀번호 검증 (최소 4자)
  if (password.length < 4) {
    throw new Error('비밀번호는 최소 4자 이상이어야 합니다.');
  }

  const internalEmail = `${loginId}@loan.local`;
  const internalPassword = padPassword(password);  // 1234 → 1234!!

  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-team-member-auth`;
  const body = { memberId, email: internalEmail, password: internalPassword };
  console.log('[DEBUG] Request URL:', url);
  console.log('[DEBUG] Request body - memberId:', body.memberId);
  console.log('[DEBUG] Request body - email:', body.email);
  console.log('[DEBUG] Request body - password length:', body.password?.length);
  console.log('[DEBUG] Full body JSON:', JSON.stringify(body));

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY
    },
    body: JSON.stringify(body)
  });

  console.log('[DEBUG] Response status:', response.status);

  const data = await response.json();
  console.log('[DEBUG] Response data:', JSON.stringify(data));

  if (!response.ok) throw new Error(data.error || 'Edge Function 호출 실패');

  return { loginId, password };  // 사용자에게는 원본 비밀번호 반환
}

// 팀원 비밀번호 초기화 (임시 비밀번호 자동 생성)
export async function resetMemberPassword(
  memberId: string
): Promise<string> {
  const tempPassword = generateTempPassword();
  const internalPassword = padPassword(tempPassword);

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/reset-team-member-password`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY
      },
      body: JSON.stringify({ memberId, password: internalPassword })
    }
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Edge Function 호출 실패');

  return tempPassword;  // 사용자에게는 원본 비밀번호 반환
}
