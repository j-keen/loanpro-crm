# TODO

## 로그인 이력 지역정보 기능 (배포 시 필요)

- [ ] Supabase SQL Editor에서 마이그레이션 실행:
  ```sql
  ALTER TABLE public.login_history ADD COLUMN IF NOT EXISTS country TEXT;
  ALTER TABLE public.login_history ADD COLUMN IF NOT EXISTS city TEXT;
  ```
