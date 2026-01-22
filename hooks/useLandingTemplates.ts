import { useState, useEffect, useCallback } from 'react';
import { LandingTemplate } from '../types';
import {
  fetchTemplates,
  addTemplate as addTemplateService,
  updateTemplate as updateTemplateService,
  deleteTemplate as deleteTemplateService,
} from '../services/landingTemplateService';

interface UseLandingTemplatesReturn {
  templates: LandingTemplate[];
  loading: boolean;
  error: string | null;
  addTemplate: (template: Omit<LandingTemplate, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateTemplate: (template: LandingTemplate) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  refetch: () => Promise<void>;
}

export function useLandingTemplates(): UseLandingTemplatesReturn {
  const [templates, setTemplates] = useState<LandingTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTemplates = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchTemplates();
      setTemplates(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '템플릿 데이터를 불러오는데 실패했습니다');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const addTemplate = useCallback(
    async (template: Omit<LandingTemplate, 'id' | 'createdAt' | 'updatedAt'>): Promise<void> => {
      try {
        const newTemplate = await addTemplateService(template);
        setTemplates(prev => [newTemplate, ...prev]);
      } catch (err) {
        setError(err instanceof Error ? err.message : '템플릿 추가에 실패했습니다');
        throw err;
      }
    },
    []
  );

  const updateTemplate = useCallback(async (template: LandingTemplate): Promise<void> => {
    try {
      const updated = await updateTemplateService(template);
      setTemplates(prev => prev.map(t => (t.id === template.id ? updated : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : '템플릿 수정에 실패했습니다');
      throw err;
    }
  }, []);

  const deleteTemplate = useCallback(async (id: string): Promise<void> => {
    try {
      await deleteTemplateService(id);
      setTemplates(prev => prev.filter(t => t.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : '템플릿 삭제에 실패했습니다');
      throw err;
    }
  }, []);

  return {
    templates,
    loading,
    error,
    addTemplate,
    updateTemplate,
    deleteTemplate,
    refetch: loadTemplates,
  };
}
