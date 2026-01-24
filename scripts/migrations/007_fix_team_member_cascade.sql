-- 팀원 삭제 시 Foreign Key 제약 조건 오류 수정
-- 기록 보존을 위해 ON DELETE SET NULL 사용

-- notices.created_by 외래 키 수정
ALTER TABLE notices
    DROP CONSTRAINT notices_created_by_fkey,
    ADD CONSTRAINT notices_created_by_fkey
        FOREIGN KEY (created_by) REFERENCES team_members(id) ON DELETE SET NULL;

-- notice_reads.member_id 외래 키 수정
ALTER TABLE notice_reads
    DROP CONSTRAINT notice_reads_member_id_fkey,
    ADD CONSTRAINT notice_reads_member_id_fkey
        FOREIGN KEY (member_id) REFERENCES team_members(id) ON DELETE SET NULL;
