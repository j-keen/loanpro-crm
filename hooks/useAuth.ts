import { useState, useEffect, useCallback, useRef } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { TeamMember } from '../types';

interface UseAuthReturn {
  user: User | null;
  session: Session | null;
  profile: TeamMember | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export function useAuth(): UseAuthReturn {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<TeamMember | null>(null);
  const [loading, setLoading] = useState(true);

  // Race condition 방지: 초기화 완료 여부 추적
  const initializedRef = useRef(false);

  // 프로필 조회 함수
  const fetchProfile = useCallback(async (userId: string): Promise<TeamMember | null> => {
    console.log('[Auth] Fetching profile for userId:', userId);
    try {
      const { data, error } = await supabase
        .from('team_members')
        .select('*')
        .eq('auth_user_id', userId)
        .maybeSingle();  // null 반환 (에러 없이) - .single()은 결과 없으면 에러 발생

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
      console.error('[Auth] Profile fetch failed:', err);
      return null;
    }
  }, []);

  useEffect(() => {
    // StrictMode에서 중복 실행 방지
    if (initializedRef.current) {
      console.log('[Auth] Already initialized, skipping...');
      return;
    }
    initializedRef.current = true;

    // Get initial session and profile
    const initializeAuth = async () => {
      try {
        console.log('[Auth] 1. Initializing auth...');
        const { data, error } = await supabase.auth.getSession();

        if (error) {
          console.error('[Auth] getSession error:', error.message);
          setLoading(false);
          return;
        }

        const session = data.session;
        console.log('[Auth] 2. Session:', session ? `User ${session.user.email}` : 'No session');

        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          console.log('[Auth] 3. Fetching profile...');
          const userProfile = await fetchProfile(session.user.id);
          setProfile(userProfile);
          console.log('[Auth] 4. Profile loaded:', userProfile?.name ?? 'none');
        }
      } catch (err) {
        console.error('[Auth] Initialization failed:', err);
      } finally {
        setLoading(false);
        console.log('[Auth] 5. Initialization complete');
      }
    };

    initializeAuth();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      // INITIAL_SESSION 이벤트는 getSession()과 중복되므로 무시
      if (event === 'INITIAL_SESSION') {
        console.log('[Auth] INITIAL_SESSION event ignored (handled by getSession)');
        return;
      }

      console.log('[Auth] Auth state changed:', event);
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        const userProfile = await fetchProfile(session.user.id);
        setProfile(userProfile);
      } else {
        setProfile(null);
      }

      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  const signIn = useCallback(async (email: string, password: string): Promise<void> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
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
