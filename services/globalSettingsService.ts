import { supabase } from '../lib/supabase';
import { ColorValue, SiteBranding } from '../types';

// 전역 설정 타입
export interface GlobalSettings {
  id: string;
  categoryColors: Record<string, ColorValue>;
  statusColors: Record<string, ColorValue>;
  visibleColumns: string[];
  branding: SiteBranding;
  updatedAt: string;
  updatedBy?: string;
}

// 기본 브랜딩 설정
export const DEFAULT_BRANDING: SiteBranding = {
  siteName: 'LoanPro CRM',
  pageTitle: 'LoanPro CRM',
  logoUrl: null,
  faviconUrl: null,
  loginTitle: 'LoanPro CRM',
  loginSubtitle: '관리자 로그인',
};

// DB 행 타입
interface DbGlobalSettings {
  id: string;
  category_colors: Record<string, ColorValue>;
  status_colors: Record<string, ColorValue>;
  visible_columns: string[];
  branding: SiteBranding | null;
  updated_at: string;
  updated_by: string | null;
}

function dbToSettings(row: DbGlobalSettings): GlobalSettings {
  return {
    id: row.id,
    categoryColors: row.category_colors || {},
    statusColors: row.status_colors || {},
    visibleColumns: row.visible_columns || [],
    branding: row.branding || DEFAULT_BRANDING,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by || undefined,
  };
}

// 전역 설정 ID (싱글톤)
const GLOBAL_SETTINGS_ID = 'global';

// 전역 설정 조회
export async function fetchGlobalSettings(): Promise<GlobalSettings | null> {
  const { data, error } = await supabase
    .from('global_settings')
    .select('*')
    .eq('id', GLOBAL_SETTINGS_ID)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      // 레코드 없음
      return null;
    }
    throw error;
  }

  return data ? dbToSettings(data) : null;
}

// 전역 설정 저장 (Admin 전용)
export async function saveGlobalSettings(
  settings: Partial<Omit<GlobalSettings, 'id' | 'updatedAt'>>,
  updatedBy?: string
): Promise<GlobalSettings> {
  const { data, error } = await supabase
    .from('global_settings')
    .upsert(
      {
        id: GLOBAL_SETTINGS_ID,
        ...(settings.categoryColors && { category_colors: settings.categoryColors }),
        ...(settings.statusColors && { status_colors: settings.statusColors }),
        ...(settings.visibleColumns && { visible_columns: settings.visibleColumns }),
        ...(settings.branding && { branding: settings.branding }),
        updated_at: new Date().toISOString(),
        updated_by: updatedBy || null,
      },
      { onConflict: 'id' }
    )
    .select()
    .single();

  if (error) throw error;

  return dbToSettings(data);
}
