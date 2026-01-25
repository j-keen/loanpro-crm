import { supabase } from '../lib/supabase';
import { LandingTemplate } from '../types';
import { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';

// Database row type (snake_case from Supabase)
interface DbLandingTemplate {
  id: string;
  name: string;
  source: string;
  title: string;
  description: string;
  team_id: string | null;
  theme_color: string | null;
  custom_color: string | null;
  success_title: string | null;
  success_message: string | null;
  duplicate_title: string | null;
  duplicate_message: string | null;
  created_at: string;
  updated_at: string;
}

// Transform DB row to app type
function dbToTemplate(row: DbLandingTemplate): LandingTemplate {
  return {
    id: row.id,
    name: row.name,
    source: row.source,
    title: row.title,
    description: row.description,
    teamId: row.team_id || undefined,
    themeColor: row.theme_color || undefined,
    customColor: row.custom_color || undefined,
    successTitle: row.success_title || undefined,
    successMessage: row.success_message || undefined,
    duplicateTitle: row.duplicate_title || undefined,
    duplicateMessage: row.duplicate_message || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Fetch all landing templates
export async function fetchTemplates(): Promise<LandingTemplate[]> {
  const { data, error } = await supabase
    .from('landing_templates')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;

  return (data || []).map(dbToTemplate);
}

// Add a new landing template
export async function addTemplate(
  template: Omit<LandingTemplate, 'id' | 'createdAt' | 'updatedAt'>
): Promise<LandingTemplate> {
  const { data, error } = await supabase
    .from('landing_templates')
    .insert({
      name: template.name,
      source: template.source,
      title: template.title,
      description: template.description,
      team_id: template.teamId || null,
      theme_color: template.themeColor || null,
      custom_color: template.customColor || null,
      success_title: template.successTitle || null,
      success_message: template.successMessage || null,
      duplicate_title: template.duplicateTitle || null,
      duplicate_message: template.duplicateMessage || null,
    })
    .select()
    .single();

  if (error) throw error;

  return dbToTemplate(data);
}

// Update an existing landing template
export async function updateTemplate(template: LandingTemplate): Promise<LandingTemplate> {
  const { data, error } = await supabase
    .from('landing_templates')
    .update({
      name: template.name,
      source: template.source,
      title: template.title,
      description: template.description,
      team_id: template.teamId || null,
      theme_color: template.themeColor || null,
      custom_color: template.customColor || null,
      success_title: template.successTitle || null,
      success_message: template.successMessage || null,
      duplicate_title: template.duplicateTitle || null,
      duplicate_message: template.duplicateMessage || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', template.id)
    .select()
    .single();

  if (error) throw error;

  return dbToTemplate(data);
}

// Delete a landing template
export async function deleteTemplate(id: string): Promise<void> {
  const { error } = await supabase
    .from('landing_templates')
    .delete()
    .eq('id', id);

  if (error) throw error;
}

export interface TemplateRealtimePayload {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new: DbLandingTemplate | null;
  old: { id: string } | null;
}

// Subscribe to landing_templates table changes
export function subscribeTemplateUpdates(
  callback: (payload: TemplateRealtimePayload) => void
): RealtimeChannel {
  return supabase
    .channel('public:landing_templates')
    .on(
      'postgres_changes' as never,
      { event: '*', schema: 'public', table: 'landing_templates' },
      (payload: RealtimePostgresChangesPayload<DbLandingTemplate>) => {
        callback({
          eventType: payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE',
          new: payload.new as DbLandingTemplate | null,
          old: payload.old as { id: string } | null,
        });
      }
    )
    .subscribe();
}
