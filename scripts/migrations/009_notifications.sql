-- 알림 테이블 생성
-- 실시간 알림 시스템: 신규접수, 담당자배정, 상태변경, 팀원변경, 공지사항
-- RBAC: 본인 알림만 조회/수정 가능

-- 테이블 생성 (먼저 테이블이 존재해야 정책 삭제 가능)
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,

    -- 수신자 정보
    recipient_member_id UUID NOT NULL REFERENCES public.team_members(id) ON DELETE CASCADE,

    -- 알림 내용
    title TEXT NOT NULL,                -- "신규 고객 접수", "담당자 배정" 등
    message TEXT NOT NULL,              -- "홍길동 고객이 접수되었습니다"
    notification_type TEXT NOT NULL,    -- customer_new, assignment, status_change, team_change, notice

    -- 연결 정보 (클릭 시 이동용)
    entity_type TEXT,                   -- customer, notice, team
    entity_id UUID,

    -- 상태
    is_read BOOLEAN DEFAULT FALSE,
    read_at TIMESTAMPTZ,

    -- 메타데이터
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 인덱스 생성 (효율적인 조회를 위해)
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications(recipient_member_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON public.notifications(notification_type);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON public.notifications(created_at DESC);

-- RLS 활성화
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- 기존 정책 삭제 (재실행 시 오류 방지)
DROP POLICY IF EXISTS "view_own_notifications" ON public.notifications;
DROP POLICY IF EXISTS "update_own_notifications" ON public.notifications;
DROP POLICY IF EXISTS "insert_notifications" ON public.notifications;

-- 본인 알림만 조회 가능
CREATE POLICY "view_own_notifications"
    ON public.notifications
    FOR SELECT
    USING (
        recipient_member_id IN (
            SELECT id FROM public.team_members WHERE auth_user_id = auth.uid()
        )
    );

-- 본인 알림만 업데이트 가능 (읽음 처리)
CREATE POLICY "update_own_notifications"
    ON public.notifications
    FOR UPDATE
    USING (
        recipient_member_id IN (
            SELECT id FROM public.team_members WHERE auth_user_id = auth.uid()
        )
    );

-- 인증된 사용자가 알림 삽입 가능
CREATE POLICY "insert_notifications"
    ON public.notifications
    FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

-- Realtime 구독 활성화 (선택적, 이미 추가된 경우 무시)
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION
    WHEN duplicate_object THEN
        -- 이미 추가된 경우 무시
        NULL;
END $$;
