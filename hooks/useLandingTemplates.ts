import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { LandingTemplate } from '../types';
import {
  fetchTemplates,
  addTemplate as addTemplateService,
  updateTemplate as updateTemplateService,
  deleteTemplate as deleteTemplateService,
  subscribeTemplateUpdates,
} from '../services/landingTemplateService';

interface UseLandingTemplatesOptions {
  enableRealtime?: boolean;
}

interface UseLandingTemplatesReturn {
  templates: LandingTemplate[];
  loading: boolean;
  error: string | null;
  addTemplate: (template: Omit<LandingTemplate, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateTemplate: (template: LandingTemplate) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  refetch: () => Promise<void>;
}

export function useLandingTemplates(options: UseLandingTemplatesOptions = {}): UseLandingTemplatesReturn {
  const { enableRealtime = true } = options;

  const [templates, setTemplates] = useState<LandingTemplate[]>([]);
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

  const loadTemplates = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;

    try {
      setLoading(true);
      setError(null);
      const data = await fetchTemplates();
      if (mountedRef.current) {
        setTemplates(data);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : '템플릿 데이터를 불러오는데 실패했습니다');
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
    loadTemplates();

    return () => {
      mountedRef.current = false;
    };
  }, [loadTemplates]);

  // Realtime subscription
  useEffect(() => {
    if (!enableRealtime) return;

    const channel = subscribeTemplateUpdates((payload) => {
      console.log('[useLandingTemplates] Realtime event:', payload.eventType);

      // Skip own mutations
      const entityId = payload.new?.id || payload.old?.id;
      if (entityId && recentMutationsRef.current.has(entityId)) {
        console.log('[useLandingTemplates] Skipping own mutation:', entityId);
        return;
      }

      // Refetch on change
      if (mountedRef.current && !fetchingRef.current) {
        loadTemplates();
      }
    });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [enableRealtime, loadTemplates]);

  const addTemplate = useCallback(
    async (template: Omit<LandingTemplate, 'id' | 'createdAt' | 'updatedAt'>): Promise<void> => {
      try {
        const newTemplate = await addTemplateService(template);
        trackMutation(newTemplate.id);
        setTemplates(prev => [newTemplate, ...prev]);
      } catch (err) {
        setError(err instanceof Error ? err.message : '템플릿 추가에 실패했습니다');
        throw err;
      }
    },
    [trackMutation]
  );

  const updateTemplate = useCallback(async (template: LandingTemplate): Promise<void> => {
    try {
      trackMutation(template.id);
      const updated = await updateTemplateService(template);
      setTemplates(prev => prev.map(t => (t.id === template.id ? updated : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : '템플릿 수정에 실패했습니다');
      throw err;
    }
  }, [trackMutation]);

  const deleteTemplate = useCallback(async (id: string): Promise<void> => {
    try {
      trackMutation(id);
      await deleteTemplateService(id);
      setTemplates(prev => prev.filter(t => t.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : '템플릿 삭제에 실패했습니다');
      throw err;
    }
  }, [trackMutation]);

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
