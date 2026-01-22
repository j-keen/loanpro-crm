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

## Architecture

### Data Flow
```
Components → Hooks (useCustomers, useTeams) → Services → Supabase
                                              ↓
                                         Transformers (snake_case ↔ camelCase)
```

### State Management
- **Auth**: `AuthContext` wraps the app, provides `user`, `signIn`, `signOut`
- **Data**: Custom hooks (`useCustomers`, `useTeams`, `useLandingTemplates`) fetch from Supabase and manage local state
- **Props**: Data flows down from `AuthenticatedApp` component to child routes

### Routing (HashRouter)
- `/` - Dashboard
- `/customers` - Customer list with bulk operations
- `/landing-mgmt` - Landing template management
- `/team` - Team member management (drag-drop with @dnd-kit)
- `/admin` - Admin tools (requires admin mode toggle)
- `/landing` - **Public** intake form (no auth, separate layout)

### Service Layer
Services in `services/` handle all Supabase operations:
- **Transformers** (`transformers.ts`): Convert between DB snake_case and app camelCase
- **Bulk operations**: `bulkDeleteCustomers`, `bulkUpdateStatus`, `bulkUpdateAssignee` use `Promise.allSettled` for partial success handling

### Data Models (types.ts)
- `Customer` - Korean enum values: `category` (신규고객, 기존고객, etc.), `status` (가망고객, 진행중, etc.)
- `LandingTemplate` - Configurable intake form variants with custom success/duplicate messages
- `Team` / `TeamMember` - Team structure with roles (Admin/Manager/Staff)

### Key Implementation Details
- **Duplicate detection**: Phone number matching in `customerService.addCustomer()` - marks as duplicate and links to original
- **Styling**: Tailwind CSS via CDN in index.html (not PostCSS)
- **Charts**: Recharts for dashboard analytics

## Environment Variables

Required in `.env.local`:
```
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

## Database Tables

- `customers` - Core customer data
- `customer_history` - Activity logs per customer
- `customer_memos` - Notes per customer
- `teams` - Team definitions
- `team_members` - Team member assignments
- `landing_templates` - Landing page configurations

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

## Notes

- All UI text is in Korean
- No testing framework configured
- User accounts created via Supabase Dashboard > Authentication > Users
