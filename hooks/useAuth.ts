import { useState, useEffect, useCallback, useRef } from 'react';
import { User, Session, AuthChangeEvent } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { TeamMember } from '../types';
import { addActivityLog } from '../services/activityLogService';

interface UseAuthReturn {
  user: User | null;
  session: Session | null;
  profile: TeamMember | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

// 타임아웃 상수
const PROFILE_FETCH_TIMEOUT = 10000; // 10초
const AUTH_FALLBACK_TIMEOUT = 15000; // 15초

export function useAuth(): UseAuthReturn {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<TeamMember | null>(null);
  const [loading, setLoading] = useState(true);

  // 마운트 상태 및 중복 호출 방지
  const mountedRef = useRef(true);
  const fetchingRef = useRef(false);
  const loadingRef = useRef(true); // 폴백 타임아웃용 최신 loading 상태
  const abortControllerRef = useRef<AbortController | null>(null);

  // 프로필 조회 함수 (10초 타임아웃 + AbortController)
  const fetchProfile = useCallback(async (userId: string): Promise<TeamMember | null> => {
    // 중복 호출 방지
    if (fetchingRef.current) {
      console.log('[Auth] Profile fetch already in progress, skipping');
      return null;
    }
    fetchingRef.current = true;

    // 이전 요청 취소
    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();

    console.log('[Auth] Fetching profile for userId:', userId);

    const timeoutId = setTimeout(() => {
      console.warn('[Auth] Profile fetch timeout, aborting...');
      abortControllerRef.current?.abort();
    }, PROFILE_FETCH_TIMEOUT);

    try {
      const { data, error } = await supabase
        .from('team_members')
        .select('*')
        .eq('auth_user_id', userId)
        .maybeSingle()
        .abortSignal(abortControllerRef.current.signal);

      clearTimeout(timeoutId);

      if (!mountedRef.current) return null;

      if (error) {
        console.warn('[Auth] Profile fetch error:', error.message, error.code);
        return null;
      }

      if (!data) {
        console.log('[Auth] No profile found for userId:', userId, '(게스트로 표시됨)');
        return null;
      }

      console.log('[Auth] Profile found:', data.name, 'Role:', data.role);

      // snake_case -> camelCase 변환
      return {
        id: data.id,
        name: data.name,
        role: data.role,
        teamId: data.team_id,
        email: data.email,
        authUserId: data.auth_user_id,
      };
    } catch (err) {
      clearTimeout(timeoutId);
      if (err instanceof Error) {
        if (err.name === 'AbortError') {
          console.error('[Auth] Profile fetch aborted (timeout or cleanup)');
        } else {
          console.error('[Auth] Profile fetch failed:', err.message);
        }
      }
      return null;
    } finally {
      fetchingRef.current = false;
    }
  }, []);

  // 인증 상태 변경 핸들러
  const handleAuthChange = useCallback(async (
    event: AuthChangeEvent,
    currentSession: Session | null
  ) => {
    console.log('[Auth] Auth event:', event, currentSession?.user?.email ?? 'no user');

    if (!mountedRef.current) return;

    // 세션과 유저 상태 동기적으로 업데이트
    setSession(currentSession);
    setUser(currentSession?.user ?? null);

    if (currentSession?.user) {
      // setTimeout으로 defer하여 Supabase 클라이언트 데드락 방지
      setTimeout(async () => {
        if (!mountedRef.current) return;

        try {
          const userProfile = await fetchProfile(currentSession.user.id);
          if (mountedRef.current) {
            setProfile(userProfile);
          }
        } catch (err) {
          console.error('[Auth] Profile fetch in handler failed:', err);
          if (mountedRef.current) {
            setProfile(null);
          }
        } finally {
          if (mountedRef.current) {
            setLoading(false);
            loadingRef.current = false;
            console.log('[Auth] Auth initialization complete via', event);
          }
        }
      }, 0);
    } else {
      setProfile(null);
      setLoading(false);
      loadingRef.current = false;
      console.log('[Auth] No session, loading complete');
    }
  }, [fetchProfile]);

  useEffect(() => {
    mountedRef.current = true;

    console.log('[Auth] Setting up auth listener...');

    // onAuthStateChange를 단일 진실 공급원으로 사용
    const { data: { subscription } } = supabase.auth.onAuthStateChange(handleAuthChange);

    // 15초 폴백 타임아웃 - 최후의 안전장치
    const fallbackTimer = setTimeout(() => {
      if (mountedRef.current && loadingRef.current) {
        console.warn('[Auth] Fallback timeout reached, forcing loading=false');
        setLoading(false);
        loadingRef.current = false;
      }
    }, AUTH_FALLBACK_TIMEOUT);

    return () => {
      console.log('[Auth] Cleaning up auth listener');
      mountedRef.current = false;
      clearTimeout(fallbackTimer);
      abortControllerRef.current?.abort();
      subscription.unsubscribe();
    };
  }, [handleAuthChange]);

  const signIn = useCallback(async (email: string, password: string): Promise<void> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;

    // IP 추적 및 로그인 이력 저장
    try {
      // 1. IP + 지역정보 가져오기 (ip-api.com)
      const geoResponse = await fetch('http://ip-api.com/json/?fields=status,query,country,city,countryCode');
      const geoData = await geoResponse.json();
      const ipAddress = geoData.query || '';
      const country = geoData.status === 'success' ? geoData.countryCode : null;
      const city = geoData.status === 'success' ? geoData.city : null;

      // 2. 이력 저장 (기존 login_history 테이블)
      if (data.user) {
        await supabase.from('login_history').insert({
          user_id: data.user.id,
          ip_address: ipAddress,
          user_agent: navigator.userAgent,
          country,
          city,
        });

        // 3. 활동 로그 저장 (새 activity_logs 테이블)
        // team_member 정보 조회
        const { data: memberData } = await supabase
          .from('team_members')
          .select('id, team_id')
          .eq('auth_user_id', data.user.id)
          .maybeSingle();

        if (memberData) {
          await addActivityLog({
            teamMemberId: memberData.id,
            teamId: memberData.team_id,
            authUserId: data.user.id,
            actionType: 'login',
            actionCategory: 'auth',
            entityType: null,
            entityId: null,
            entityName: null,
            detail: '로그인',
            detailJson: null,
            ipAddress: ipAddress,
            userAgent: navigator.userAgent,
          });
        }
      }
    } catch (err) {
      // 로그인 자체는 성공했으므로, 이력 저장 실패는 콘솔에만 기록하고 흐름을 막지 않음
      console.error('[Auth] Failed to record login history:', err);
    }
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    // 즉시 상태 초기화 (UX 개선)
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  return {
    user,
    session,
    profile,
    loading,
    signIn,
    signOut,
  };
}
