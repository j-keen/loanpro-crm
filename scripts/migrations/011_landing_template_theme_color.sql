-- 랜딩 템플릿 테마 색상 및 모달 커스터마이징 필드 추가
-- 실행 방법: Supabase SQL Editor에서 실행

-- 테마 색상 필드 추가
ALTER TABLE landing_templates
ADD COLUMN IF NOT EXISTS theme_color TEXT DEFAULT 'blue';

-- 커스텀 색상 필드 추가
ALTER TABLE landing_templates
ADD COLUMN IF NOT EXISTS custom_color TEXT;

-- 모달 커스터마이징 필드 추가 (기존에 없는 경우)
ALTER TABLE landing_templates
ADD COLUMN IF NOT EXISTS success_title TEXT;

ALTER TABLE landing_templates
ADD COLUMN IF NOT EXISTS success_message TEXT;

ALTER TABLE landing_templates
ADD COLUMN IF NOT EXISTS duplicate_title TEXT;

ALTER TABLE landing_templates
ADD COLUMN IF NOT EXISTS duplicate_message TEXT;

-- 코멘트 추가
COMMENT ON COLUMN landing_templates.theme_color IS '테마 색상 프리셋 키 (blue, emerald, violet, rose, amber, cyan, slate, custom)';
COMMENT ON COLUMN landing_templates.custom_color IS '커스텀 색상 hex 값 (예: #3b82f6)';
COMMENT ON COLUMN landing_templates.success_title IS '접수 성공 모달 제목';
COMMENT ON COLUMN landing_templates.success_message IS '접수 성공 모달 메시지';
COMMENT ON COLUMN landing_templates.duplicate_title IS '중복 접수 모달 제목';
COMMENT ON COLUMN landing_templates.duplicate_message IS '중복 접수 모달 메시지';
