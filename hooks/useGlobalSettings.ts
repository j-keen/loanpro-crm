import { useState, useEffect, useCallback } from 'react';
import { ColorValue, CustomerCategory, CustomerStatus, SiteBranding } from '../types';
import {
  fetchGlobalSettings,
  saveGlobalSettings,
  GlobalSettings,
  DEFAULT_BRANDING,
} from '../services/globalSettingsService';

// 기본 컬럼 목록 (AVAILABLE_COLUMNS와 동기화)
const DEFAULT_VISIBLE_COLUMNS = [
  'source', 'category', 'status', 'name', 'createdAt', 'updatedAt',
  'birthDate', 'phone', 'existingLoanAmount', 'creditScore', 'neededAmount', 'assignedMemberId'
];

// 기본 색상
const DEFAULT_CATEGORY_COLORS: Record<string, ColorValue> = {
  [CustomerCategory.New]: { bg: '#dbeafe', text: '#1e40af' },
  [CustomerCategory.Existing]: { bg: '#f3e8ff', text: '#6b21a8' },
  [CustomerCategory.Blacklist]: { bg: '#1f2937', text: '#ffffff' },
  [CustomerCategory.VIP]: { bg: '#fef9c3', text: '#854d0e' },
};

const DEFAULT_STATUS_COLORS: Record<string, ColorValue> = {
  [CustomerStatus.Potential]: { bg: '#eef2ff', text: '#4f46e5' },
  [CustomerStatus.InProgress]: { bg: '#fef9c3', text: '#854d0e' },
  [CustomerStatus.Completed]: { bg: '#dcfce7', text: '#166534' },
  [CustomerStatus.Redial]: { bg: '#ffedd5', text: '#9a3412' },
  [CustomerStatus.Missed]: { bg: '#fed7aa', text: '#7c2d12' },
  [CustomerStatus.Cancelled]: { bg: '#dc2626', text: '#ffffff' },
};

interface UseGlobalSettingsReturn {
  // 색상 설정
  categoryColors: Record<string, ColorValue>;
  statusColors: Record<string, ColorValue>;
  setCategoryColor: (category: string, color: ColorValue) => void;
  setStatusColor: (status: string, color: ColorValue) => void;

  // 컬럼 표시 설정
  visibleColumns: string[];
  setVisibleColumns: (columns: string[]) => void;
  toggleColumnVisibility: (columnId: string) => void;

  // 브랜딩 설정
  branding: SiteBranding;
  setBranding: (branding: SiteBranding) => void;

  // 상태
  loading: boolean;
  saving: boolean;

  // 저장 (Admin 전용)
  saveSettings: (updatedBy?: string) => Promise<void>;
  saveBranding: (branding: SiteBranding, updatedBy?: string) => Promise<void>;
  resetToDefaults: () => void;
}

export function useGlobalSettings(): UseGlobalSettingsReturn {
  const [categoryColors, setCategoryColors] = useState<Record<string, ColorValue>>(DEFAULT_CATEGORY_COLORS);
  const [statusColors, setStatusColors] = useState<Record<string, ColorValue>>(DEFAULT_STATUS_COLORS);
  const [visibleColumns, setVisibleColumnsState] = useState<string[]>(DEFAULT_VISIBLE_COLUMNS);
  const [branding, setBrandingState] = useState<SiteBranding>(DEFAULT_BRANDING);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // DB에서 전역 설정 로드
  useEffect(() => {
    const loadSettings = async () => {
      try {
        setLoading(true);
        const settings = await fetchGlobalSettings();
        if (settings) {
          setCategoryColors({ ...DEFAULT_CATEGORY_COLORS, ...settings.categoryColors });
          setStatusColors({ ...DEFAULT_STATUS_COLORS, ...settings.statusColors });
          if (settings.visibleColumns.length > 0) {
            setVisibleColumnsState(settings.visibleColumns);
          }
          setBrandingState(settings.branding || DEFAULT_BRANDING);
        }
      } catch (err) {
        console.error('[useGlobalSettings] Failed to load:', err);
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, []);

  // 단일 카테고리 색상 변경
  const setCategoryColor = useCallback((category: string, color: ColorValue) => {
    setCategoryColors(prev => ({ ...prev, [category]: color }));
  }, []);

  // 단일 상태 색상 변경
  const setStatusColor = useCallback((status: string, color: ColorValue) => {
    setStatusColors(prev => ({ ...prev, [status]: color }));
  }, []);

  // 컬럼 표시 설정
  const setVisibleColumns = useCallback((columns: string[]) => {
    setVisibleColumnsState(columns);
  }, []);

  // 컬럼 토글
  const toggleColumnVisibility = useCallback((columnId: string) => {
    setVisibleColumnsState(prev =>
      prev.includes(columnId)
        ? prev.filter(id => id !== columnId)
        : [...prev, columnId]
    );
  }, []);

  // 브랜딩 설정 변경
  const setBranding = useCallback((newBranding: SiteBranding) => {
    setBrandingState(newBranding);
  }, []);

  // DB에 저장 (Admin 전용)
  const saveSettings = useCallback(async (updatedBy?: string) => {
    try {
      setSaving(true);
      await saveGlobalSettings({
        categoryColors,
        statusColors,
        visibleColumns,
        branding,
      }, updatedBy);
    } catch (err) {
      console.error('[useGlobalSettings] Failed to save:', err);
      throw err;
    } finally {
      setSaving(false);
    }
  }, [categoryColors, statusColors, visibleColumns, branding]);

  // 브랜딩만 저장 (Admin 전용)
  const saveBranding = useCallback(async (newBranding: SiteBranding, updatedBy?: string) => {
    try {
      setSaving(true);
      await saveGlobalSettings({ branding: newBranding }, updatedBy);
      setBrandingState(newBranding);
    } catch (err) {
      console.error('[useGlobalSettings] Failed to save branding:', err);
      throw err;
    } finally {
      setSaving(false);
    }
  }, []);

  // 기본값 복원
  const resetToDefaults = useCallback(() => {
    setCategoryColors(DEFAULT_CATEGORY_COLORS);
    setStatusColors(DEFAULT_STATUS_COLORS);
    setVisibleColumnsState(DEFAULT_VISIBLE_COLUMNS);
    setBrandingState(DEFAULT_BRANDING);
  }, []);

  return {
    categoryColors,
    statusColors,
    setCategoryColor,
    setStatusColor,
    visibleColumns,
    setVisibleColumns,
    toggleColumnVisibility,
    branding,
    setBranding,
    loading,
    saving,
    saveSettings,
    saveBranding,
    resetToDefaults,
  };
}
