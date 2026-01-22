import { supabase } from '../lib/supabase';
import { LandingTemplate } from '../types';

// Database row type (snake_case from Supabase)
interface DbLandingTemplate {
  id: string;
  name: string;
  source: string;
  title: string;
  description: string;
  team_id: string | null;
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
