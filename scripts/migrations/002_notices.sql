-- 공지사항 테이블
CREATE TABLE IF NOT EXISTS notices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  content TEXT,
  priority VARCHAR(20) DEFAULT 'normal', -- normal, important, urgent
  is_pinned BOOLEAN DEFAULT FALSE,
  target_type VARCHAR(20) DEFAULT 'all', -- all, team, role
  target_id UUID, -- team_id if target_type='team'
  target_role VARCHAR(20), -- role if target_type='role'
  expires_at TIMESTAMPTZ,
  created_by UUID REFERENCES team_members(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 공지 확인 테이블
CREATE TABLE IF NOT EXISTS notice_reads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notice_id UUID REFERENCES notices(id) ON DELETE CASCADE,
  member_id UUID REFERENCES team_members(id),
  read_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(notice_id, member_id)
);

-- 인덱스
CREATE INDEX IF NOT EXISTS idx_notices_created_at ON notices(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notices_target ON notices(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_notice_reads_notice ON notice_reads(notice_id);

-- RLS 정책
ALTER TABLE notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE notice_reads ENABLE ROW LEVEL SECURITY;

-- 모든 인증된 사용자가 공지 읽기 가능
CREATE POLICY "notices_select_policy" ON notices
  FOR SELECT USING (auth.role() = 'authenticated');

-- Admin/Manager만 공지 생성 가능
CREATE POLICY "notices_insert_policy" ON notices
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- 작성자 또는 Admin만 수정 가능
CREATE POLICY "notices_update_policy" ON notices
  FOR UPDATE USING (auth.role() = 'authenticated');

-- Admin만 삭제 가능 또는 작성자 본인
CREATE POLICY "notices_delete_policy" ON notices
  FOR DELETE USING (auth.role() = 'authenticated');

-- 공지 확인 정책
CREATE POLICY "notice_reads_all" ON notice_reads
  FOR ALL USING (auth.role() = 'authenticated');
