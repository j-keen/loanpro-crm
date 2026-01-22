import { useState, useEffect, useCallback } from 'react';
import { ColorValue, CustomerCategory, CustomerStatus } from '../types';
import {
  fetchUserColorSettings,
  saveUserColorSettings,
} from '../services/userColorSettingsService';

// Default colors (fallback when no user settings exist)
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

interface UseUserColorSettingsReturn {
  categoryColors: Record<string, ColorValue>;
  statusColors: Record<string, ColorValue>;
  loading: boolean;
  saving: boolean;
  setCategoryColor: (category: string, color: ColorValue) => void;
  setStatusColor: (status: string, color: ColorValue) => void;
  saveColors: () => Promise<void>;
  resetToDefaults: () => void;
}

export function useUserColorSettings(userId: string | null): UseUserColorSettingsReturn {
  const [categoryColors, setCategoryColors] = useState<Record<string, ColorValue>>(DEFAULT_CATEGORY_COLORS);
  const [statusColors, setStatusColors] = useState<Record<string, ColorValue>>(DEFAULT_STATUS_COLORS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Load settings from DB
  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    const loadSettings = async () => {
      try {
        setLoading(true);
        const settings = await fetchUserColorSettings(userId);
        if (settings) {
          setCategoryColors({ ...DEFAULT_CATEGORY_COLORS, ...settings.categoryColors });
          setStatusColors({ ...DEFAULT_STATUS_COLORS, ...settings.statusColors });
        }
      } catch (err) {
        console.error('[useUserColorSettings] Failed to load settings:', err);
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, [userId]);

  // Update single category color
  const setCategoryColor = useCallback((category: string, color: ColorValue) => {
    setCategoryColors(prev => ({ ...prev, [category]: color }));
  }, []);

  // Update single status color
  const setStatusColor = useCallback((status: string, color: ColorValue) => {
    setStatusColors(prev => ({ ...prev, [status]: color }));
  }, []);

  // Save all colors to DB
  const saveColors = useCallback(async () => {
    if (!userId) return;

    try {
      setSaving(true);
      await saveUserColorSettings(userId, categoryColors, statusColors);
    } catch (err) {
      console.error('[useUserColorSettings] Failed to save settings:', err);
      throw err;
    } finally {
      setSaving(false);
    }
  }, [userId, categoryColors, statusColors]);

  // Reset to defaults
  const resetToDefaults = useCallback(() => {
    setCategoryColors(DEFAULT_CATEGORY_COLORS);
    setStatusColors(DEFAULT_STATUS_COLORS);
  }, []);

  return {
    categoryColors,
    statusColors,
    loading,
    saving,
    setCategoryColor,
    setStatusColor,
    saveColors,
    resetToDefaults,
  };
}
