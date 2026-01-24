# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

LoanPro CRM is a Korean-language loan customer relationship management system built with React + Supabase. It features real-time dashboards, customer tracking with duplicate detection, team management, landing page templates, and a public intake form.

## Commands

```bash
npm install      # Install dependencies
npm run dev      # Start Vite dev server
npm run build    # Production build to /dist
npm run preview  # Preview production build
npm run seed     # Populate database with sample data (tsx scripts/seed.ts)
```

## Folder Structure

```
├── components/          # React UI components
│   ├── Dashboard/       # Dashboard sub-components (KPI, charts, notices)
│   ├── LandingManagement/  # Landing template management
│   └── ui/              # Shared UI (LoadingSpinner, ErrorMessage)
├── hooks/               # 12 custom hooks (useCustomers, useAuth, etc.)
├── services/            # Supabase operations + transformers.ts
├── context/             # AuthContext (global auth state)
├── lib/                 # supabase.ts (client config)
├── utils/               # permissions.ts (RBAC helpers)
├── scripts/migrations/  # SQL migration files (002_, 003_, ...)
└── types.ts             # All TypeScript interfaces
```

## Architecture

### Data Flow
```
Components → Hooks (useCustomers, useTeams) → Services → Supabase
                                              ↓
                                         Transformers (snake_case ↔ camelCase)
```

### State Management
- **Auth**: `AuthContext` wraps the app, provides `user`, `profile` (TeamMember), `signIn`, `signOut`
- **Data**: Custom hooks (`useCustomers`, `useTeams`, `useLandingTemplates`, `useGlobalSettings`, `useActivityLogs`) fetch from Supabase and manage local state
- **Props**: Data flows down from `AuthenticatedApp` component to child routes
- **Auto-refresh**: Data refreshes every 5 minutes in `AuthenticatedApp`

### Routing (HashRouter)
- `/` - Dashboard
- `/customers` - Customer list with bulk operations
- `/landing-mgmt` - Landing template management (Admin/Manager only)
- `/team` - Team member management with drag-drop (@dnd-kit) (Admin/Manager only)
- `/admin` - Admin tools (Admin only)
- `/landing` - **Public** intake form (no auth, separate layout)

### Service Layer
Services in `services/` handle all Supabase operations:
- **Transformers** (`transformers.ts`): Convert between DB snake_case and app camelCase
- **Bulk operations**: `bulkDeleteCustomers`, `bulkUpdateStatus`, `bulkUpdateAssignee` use `Promise.allSettled` for partial success handling
- **Supabase client** (`lib/supabase.ts`): Configured with 15-second fetch timeout, PKCE auth flow

### Data Models (types.ts)

**Enums (Korean values)**
- `CustomerCategory`: `신규고객 | 기존고객 | 사고자(블랙) | VIP`
- `CustomerStatus`: `가망고객 | 진행중 | 완료 | 재통화 | 부재 | 취소`
- `NoticePriority`: `normal | important | urgent`
- `NoticeTargetType`: `all | team | role`

**Customer** - Core entity with duplicate detection
- `phone` (UNIQUE) - used for duplicate matching
- `isDuplicate`, `originalId` - links duplicate to original
- `assignedTeamId`, `assignedMemberId` - assignment
- `history: HistoryLog[]`, `memos: Memo[]` - relations

**TeamMember** - Linked to Supabase Auth
- `role`: `Admin | Manager | Staff`
- `authUserId` - links to `auth.users.id`

**ActivityLog** - RBAC-filtered audit trail
- `actionType`: login, customer_create, status_change, assignment_change, memo_add, etc.
- `detailJson`: `{ before, after, changedFields }` for change tracking

**Other**: `LandingTemplate`, `Notice`, `SiteBranding`, `UserColorSettings`

### Key Implementation Details
- **Duplicate detection**: Phone number matching in `customerService.addCustomer()` - marks as duplicate and links to original
- **Styling**: Tailwind CSS via CDN in index.html (not PostCSS)
- **Charts**: Recharts for dashboard analytics
- **RBAC filtering**: Customers/templates filtered in `App.tsx` based on user role (`filteredCustomers`, `filteredTemplates`)

## Environment Variables

Required in `.env.local`:
```
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

## Database Tables

| Table | Key Columns | Notes |
|-------|-------------|-------|
| `customers` | `phone` (UNIQUE), `is_duplicate`, `original_id` FK | Duplicate detection via phone |
| `customer_history` | `customer_id` FK (CASCADE) | Per-customer action logs |
| `customer_memos` | `customer_id` FK (CASCADE) | Per-customer notes |
| `teams` | `name` (UNIQUE) | Team definitions |
| `team_members` | `auth_user_id` (UNIQUE) FK to `auth.users` | Links to Supabase Auth |
| `landing_templates` | `source`, `team_id` FK | URL param → team routing |
| `notices` | `target_type`, `target_id`, `expires_at` | Targeted announcements |
| `notice_reads` | `notice_id`, `member_id` (UNIQUE pair) | Read tracking |
| `global_settings` | `id='global'` (singleton) | Site branding, colors |
| `user_color_settings` | `auth_user_id` FK | Per-user color prefs |
| `activity_logs` | `team_member_id`, `action_type`, `detail_json` | **RLS by role** |
| `login_history` | `user_id` FK | Legacy (prefer activity_logs) |

**RLS Policies on `activity_logs`:**
- Admin: view all logs
- Manager: own team's logs only
- Staff: own actions only

## Database Migrations

SQL migration files are in `scripts/migrations/` with sequential numbering (001_, 002_, etc.). Run migrations manually in Supabase SQL Editor in order.

## Edge Functions

### 배포
```bash
npx supabase login                              # 최초 1회
npx supabase functions deploy <function-name>   # 함수 배포
```

### 호출 시 필수 헤더 (가드레일)
**Edge Function 호출 시 반드시 Authorization 헤더를 포함해야 합니다.**

```typescript
// ✅ 올바른 방법
const response = await fetch(url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
    'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY
  },
  body: JSON.stringify(data)
});

// ❌ 잘못된 방법 - 401 Unauthorized 오류 발생
const response = await fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data)
});
```

### Edge Functions 목록
- `create-team-member-auth` - 팀원 로그인 계정 생성
- `reset-team-member-password` - 팀원 비밀번호 초기화

## Role-Based Permissions (RBAC)

| 권한 | Admin | Manager | Staff |
|------|-------|---------|-------|
| 고객 조회 | 전체 | 자기 팀만 | 본인 담당만 |
| 고객 삭제 | ✓ | ✗ | ✗ |
| 담당자 변경 | ✓ | ✓ (자기 팀) | ✗ |
| 팀 조회 | 전체 | 자기 팀만 | ✗ |
| 팀 관리 (추가/삭제) | ✓ | ✗ | ✗ |
| 팀원 추가 | ✓ | ✗ | ✗ |
| 팀원 수정/삭제 | ✓ | ✓ (자기 팀) | ✗ |
| 랜딩 관리 | 전체 | 자기 팀만 | ✗ |
| 관리자 도구 (CSV) | ✓ | ✗ | ✗ |

**구현 위치:**
- 권한 정의: `utils/permissions.ts`
- 고객/템플릿 필터링: `App.tsx` (`filteredCustomers`, `filteredTemplates`)
- 삭제 권한 체크: `components/CustomerList.tsx` (`canDelete`)

## Maintenance Notes

### High-Impact Files (change with care)
| File | Size | Impact |
|------|------|--------|
| `App.tsx` | 15KB | RBAC filtering, routing, all data hooks |
| `CustomerList.tsx` | 60KB | Bulk operations, table rendering |
| `types.ts` | 7KB | Shared across all components |
| `transformers.ts` | 7KB | DB ↔ App field mapping |

### Code Patterns
- **Transformers**: `services/transformers.ts` converts DB `snake_case` ↔ app `camelCase`
- **Optimistic updates**: Hooks update local state immediately, then sync to DB
- **Bulk operations**: Use `Promise.allSettled` for partial failure handling
- **Timeouts**: Supabase client has 15-second fetch timeout with AbortController

### When Adding New Fields
1. Add to interface in `types.ts`
2. Add mapping in `transformers.ts` (both directions)
3. Create migration in `scripts/migrations/` (increment number)
4. Run migration in Supabase SQL Editor

## Branch Workflow

```
main (프로덕션) ← dev (개발/테스트) ← feature branches
```

### 개발 프로세스
1. `dev` 브랜치에서 개발/수정
2. `git push` → Vercel 프리뷰 URL 자동 생성
3. 프리뷰에서 테스트
4. 완료 후 `main`으로 머지 (PR 또는 직접)
5. `main` 머지 → 프로덕션 자동 배포

### 브랜치 명령어
```bash
git checkout dev              # dev 브랜치로 이동
git checkout -b feature/xxx   # 새 기능 브랜치 생성
git push -u origin dev        # dev 푸시 (프리뷰 배포)
```

## Git 협업 규칙 (Claude 필수 준수)

### 1. 기능 단위 커밋 (Atomic Commit)
- 하나의 기능 또는 버그 수정이 완료되면 **즉시** `git add` + `git commit`
- 여러 기능을 한 커밋에 묶지 않음
- 예: 헤더 수정 → 커밋 → 푸터 수정 → 커밋

### 2. 커밋 메시지 규칙
- **한글**로 작성
- **동사**로 시작
- 예시:
  - ✅ "로그인 버튼 색상 변경"
  - ✅ "API 호출 로직 수정"
  - ✅ "사용자 인증 버그 수정"
  - ❌ "버튼 수정함" (과거형 X)
  - ❌ "Fixed login bug" (영어 X)

### 3. 상태 확인 선행
- 작업 시작 전 **반드시** `git status` 실행
- 기존 작업 내용 확인 후 진행
- 충돌 가능성 사전 파악

### 4. 배포 브랜치 보호
- `main` 브랜치에서 **직접 수정 금지**
- 항상 `dev` 또는 `feature/*` 브랜치에서 작업
- 사용자에게 브랜치 생성/전환 제안

## Notes

- All UI text is in Korean
- No testing framework configured
- User accounts created via Supabase Dashboard > Authentication > Users
