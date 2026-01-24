-- 활동 로그 테이블 생성
-- 대시보드의 실시간 활동을 누적 히스토리 형태로 저장
-- RBAC: Admin(전체), Manager(자신+팀), Staff(자신만)

-- 기존 정책 삭제 (재실행 시 오류 방지)
DROP POLICY IF EXISTS "Users can insert activity logs" ON public.activity_logs;
DROP POLICY IF EXISTS "Admins can view all activity logs" ON public.activity_logs;
DROP POLICY IF EXISTS "Managers can view team activity logs" ON public.activity_logs;
DROP POLICY IF EXISTS "Staff can view own activity logs" ON public.activity_logs;

CREATE TABLE IF NOT EXISTS public.activity_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,

    -- 누가 수행했는지 (RBAC 필터링용)
    team_member_id UUID REFERENCES public.team_members(id) ON DELETE SET NULL,
    team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
    auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,

    -- 어떤 작업인지
    action_type TEXT NOT NULL,      -- 'login', 'customer_create', 'customer_update', 'status_change', 'assignment_change', 'memo_add'
    action_category TEXT NOT NULL,  -- 'auth', 'customer', 'system'

    -- 대상 정보 (선택적)
    entity_type TEXT,               -- 'customer', 'team_member', 'team', 'landing_template'
    entity_id UUID,
    entity_name TEXT,               -- 조인 없이 표시용 (예: 고객명)

    -- 상세 내용
    detail TEXT,                    -- 사람이 읽을 수 있는 설명
    detail_json JSONB,              -- 변경 전/후 데이터 { before: {...}, after: {...}, changedFields: [...] }

    -- 메타데이터
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 인덱스 생성 (효율적인 조회를 위해)
CREATE INDEX IF NOT EXISTS idx_activity_logs_team_member_id ON public.activity_logs(team_member_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_team_id ON public.activity_logs(team_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action_type ON public.activity_logs(action_type);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON public.activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_entity ON public.activity_logs(entity_type, entity_id);

-- RLS 활성화
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- 모든 인증된 사용자가 자신의 활동 로그를 삽입할 수 있음
CREATE POLICY "Users can insert activity logs"
    ON public.activity_logs
    FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

-- Admin: 모든 활동 로그 조회 가능
CREATE POLICY "Admins can view all activity logs"
    ON public.activity_logs
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.team_members
            WHERE auth_user_id = auth.uid() AND role = 'Admin'
        )
    );

-- Manager: 자신의 팀 활동 로그 조회 가능
CREATE POLICY "Managers can view team activity logs"
    ON public.activity_logs
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.team_members tm
            WHERE tm.auth_user_id = auth.uid()
            AND tm.role = 'Manager'
            AND (
                activity_logs.team_id = tm.team_id
                OR activity_logs.team_member_id = tm.id
            )
        )
    );

-- Staff: 자신의 활동 로그만 조회 가능
CREATE POLICY "Staff can view own activity logs"
    ON public.activity_logs
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.team_members tm
            WHERE tm.auth_user_id = auth.uid()
            AND tm.role = 'Staff'
            AND activity_logs.team_member_id = tm.id
        )
    );

-- Realtime 구독 활성화 (선택적, 이미 추가된 경우 무시)
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.activity_logs;
EXCEPTION
    WHEN duplicate_object THEN
        -- 이미 추가된 경우 무시
        NULL;
END $$;
