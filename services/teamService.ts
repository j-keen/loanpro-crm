import { supabase } from '../lib/supabase';
import { Team, TeamMember } from '../types';
import { DbTeam, DbTeamMember, dbToTeam, dbToTeamMember } from './transformers';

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

// Delete a team member
export async function deleteMember(memberId: string): Promise<void> {
  const { error } = await supabase
    .from('team_members')
    .delete()
    .eq('id', memberId);

  if (error) throw error;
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
