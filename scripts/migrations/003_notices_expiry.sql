-- Migration to add flexible expiry columns and notice_reads table for notices
-- File: scripts/migrations/003_notices_expiry.sql

-- 1. Add optional start and end expiry timestamps to notices (check if exists)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notices' AND column_name = 'expires_at_start') THEN
        ALTER TABLE notices ADD COLUMN expires_at_start TIMESTAMP NULL;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notices' AND column_name = 'expires_at_end') THEN
        ALTER TABLE notices ADD COLUMN expires_at_end TIMESTAMP NULL;
    END IF;
END $$;

-- 2. Create table to store read status per member (check if exists)
CREATE TABLE IF NOT EXISTS notice_reads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notice_id UUID NOT NULL REFERENCES notices(id) ON DELETE CASCADE,
  member_id UUID NOT NULL,
  read_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (notice_id, member_id)
);

-- Optional: Index for faster lookup (check if exists)
CREATE INDEX IF NOT EXISTS idx_notice_reads_notice ON notice_reads(notice_id);
CREATE INDEX IF NOT EXISTS idx_notice_reads_member ON notice_reads(member_id);
