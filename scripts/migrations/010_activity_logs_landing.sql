-- 활동 로그 RLS 정책 수정
-- 랜딩페이지 접수 로그를 허용하기 위한 수정 (team_member_id가 null인 경우)

-- 기존 INSERT 정책 삭제
DROP POLICY IF EXISTS "Users can insert activity logs" ON public.activity_logs;

-- 새 INSERT 정책: 인증된 사용자 OR 시스템/랜딩 로그 허용
CREATE POLICY "Users can insert activity logs"
    ON public.activity_logs
    FOR INSERT
    WITH CHECK (
        auth.uid() IS NOT NULL  -- 인증된 사용자
        OR team_member_id IS NULL  -- 시스템/랜딩 로그 (비로그인)
    );

-- 기존 Admin SELECT 정책 삭제 후 재생성 (시스템 로그 포함)
DROP POLICY IF EXISTS "Admins can view all activity logs" ON public.activity_logs;

CREATE POLICY "Admins can view all activity logs"
    ON public.activity_logs
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.team_members
            WHERE auth_user_id = auth.uid() AND role = 'Admin'
        )
    );

-- 기존 Manager SELECT 정책 삭제 후 재생성 (시스템 로그 포함)
DROP POLICY IF EXISTS "Managers can view team activity logs" ON public.activity_logs;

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
                OR activity_logs.team_member_id IS NULL  -- 시스템/랜딩 로그도 조회 가능
            )
        )
    );
