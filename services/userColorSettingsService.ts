import { supabase } from '../lib/supabase';
import { UserColorSettings, ColorValue } from '../types';

// Database row type (snake_case from Supabase)
interface DbUserColorSettings {
  id: string;
  auth_user_id: string;
  category_colors: Record<string, ColorValue>;
  status_colors: Record<string, ColorValue>;
  created_at: string;
  updated_at: string;
}

// Transform DB row to app type
function dbToSettings(row: DbUserColorSettings): UserColorSettings {
  return {
    id: row.id,
    authUserId: row.auth_user_id,
    categoryColors: row.category_colors || {},
    statusColors: row.status_colors || {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Fetch color settings for a user
export async function fetchUserColorSettings(authUserId: string): Promise<UserColorSettings | null> {
  const { data, error } = await supabase
    .from('user_color_settings')
    .select('*')
    .eq('auth_user_id', authUserId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      // No rows found - return null
      return null;
    }
    throw error;
  }

  return data ? dbToSettings(data) : null;
}

// Save color settings (upsert)
export async function saveUserColorSettings(
  authUserId: string,
  categoryColors: Record<string, ColorValue>,
  statusColors: Record<string, ColorValue>
): Promise<UserColorSettings> {
  const { data, error } = await supabase
    .from('user_color_settings')
    .upsert(
      {
        auth_user_id: authUserId,
        category_colors: categoryColors,
        status_colors: statusColors,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'auth_user_id' }
    )
    .select()
    .single();

  if (error) throw error;

  return dbToSettings(data);
}
