# ADR-001: React + Supabase Tech Stack

**Status:** Accepted

**Date:** 2025-01-26

**Authors:** LoanPro CRM Development Team

---

## Context

LoanPro CRM required a technology stack that could support:
- Korean-language loan customer relationship management with real-time synchronization
- Role-based access control (RBAC) with multiple permission levels (Admin, Manager, Staff)
- Rapid development without complex backend infrastructure
- Real-time customer updates across multiple users
- Public intake form accessible without authentication

The team evaluated several approaches and needed to balance developer productivity, scalability, and operational complexity.

---

## Decision

**Selected: React 19 + Vite 6 + Supabase (PostgreSQL + Realtime + Auth)**

### Architecture Overview

```
Browser → React (Vite)
          ↓
      React Router (HashRouter)
          ↓
    Custom Hooks (useCustomers, useTeams, etc.)
          ↓
    Service Layer (Transformers + API calls)
          ↓
      Supabase Client (with 15s timeout)
          ↓
   PostgreSQL Database
   └── Realtime Subscriptions
   └── Row-Level Security (RLS)
   └── Authentication (PKCE)
```

### Why Each Component

**React 19 + Vite 6:**
- Modern ES modules with blazing-fast HMR (hot module replacement)
- Excellent developer experience during active development
- Small bundle size suitable for browser-based SPA
- Component-based UI perfectly matches CRM dashboard structure (KPIs, tables, forms)

**Supabase as BaaS:**
- **PostgreSQL strength**: Complex RBAC via Row-Level Security (RLS) policies
- **Real-time database**: `postgres_changes` subscription model eliminates polling for most updates
- **Authentication**: Supabase Auth with PKCE flow simplifies team member account management
- **Edge Functions**: Optional serverless compute for specialized operations (team member creation, password reset)
- **No server ops**: Focus on feature development rather than infrastructure

**HashRouter (not BrowserRouter):**
- Works on static hosting (Vercel) without server-side routing config
- Public `/landing` page lives on same domain without special backend routing
- Ugly URLs (`/#/customers`) are acceptable trade-off for simplicity

**Custom Hooks + Service Layer:**
- Separation of concerns: Components don't know about Supabase API directly
- Easy to test and mock (relevant for future test coverage)
- Transformer pattern cleanly converts DB `snake_case` ↔ app `camelCase`

---

## Consequences

### Positive

1. **Rapid MVP Development**: No backend server to build or maintain. Deploy SPA to Vercel, add Supabase connection string, ship.

2. **Real-Time Synchronization**: Built-in Supabase Realtime (postgres_changes) means when Admin updates a customer, Staff member's dashboard reflects change within seconds (no refresh needed).

3. **Strong RBAC**: PostgreSQL RLS policies enforce permission checks at the database layer:
   - Activity logs filtered by role (Admin sees all, Manager sees team's, Staff sees own)
   - Public landing form uses RLS to allow anonymous inserts
   - Prevents accidental data leaks even if UI permission checks fail

4. **Scalability**: Supabase handles connection pooling, backups, and scaling. Focus on application logic.

5. **Cost Effective**: Free tier supports small teams (up to ~200K API calls/month). Pay-as-you-go for growth.

### Negative

1. **Vendor Lock-In**: All data lives in Supabase. Migrating to self-hosted PostgreSQL requires extracting data and reconfiguring; migrating to different BaaS is non-trivial.

2. **No Offline Support**: App requires internet connection. Can't work offline and sync later (not a requirement now, but limits mobile adoption).

3. **No Server-Side Rendering (SSR)**: Public landing page is client-side rendered, limiting SEO optimization. (Not critical for internal CRM tool, but impacts public discoverability.)

4. **Limited Custom Business Logic**: Complex algorithms (e.g., AI-powered lead scoring) are harder to implement with just Supabase. Would need Edge Functions or external service integration.

5. **Realtime Costs**: Each active connection consumes Supabase realtime quota. High concurrent users may exceed free tier limits ($5/user/month for realtime after free quota).

### Trade-offs

| Concern | Choice | Why |
|---------|--------|-----|
| **Backend complexity vs. Speed** | Supabase BaaS | Sacrifice backend control for 10x faster development |
| **URL aesthetics vs. Simplicity** | HashRouter with ugly URLs | Trade ugly URLs for zero server-side routing config |
| **Real-time cost vs. Features** | Built-in postgres_changes | Accept realtime quota usage for seamless multi-user experience |
| **Strong typing vs. Runtime safety** | TypeScript types + DB transforms | Both—typed app interfaces + DB-layer RLS enforce safety |

---

## Alternatives Considered

### 1. Next.js + Prisma + PostgreSQL (Self-Hosted)

```
Rejected because:
- Requires Node.js server (added operational burden)
- Prisma adds ORM complexity without offsetting RLS benefits
- Self-hosted DB requires backups, monitoring, scaling decisions
- Slower MVP (need to set up server auth, connection pooling, etc.)

Use if: Team has backend expertise and wants maximum customization
```

### 2. Firebase + Firestore

```
Rejected because:
- Firestore RLS is simpler than PostgreSQL (harder to enforce fine-grained RBAC)
- No native RBAC—must implement permission logic in client/function code
- Vendor lock-in to Google (similar concern as Supabase, but less portable)
- Pricing less predictable for rapid scaling

Use if: Team prefers Google ecosystem and doesn't need complex permissions
```

### 3. Remix/SvelteKit (with SSR)

```
Rejected because:
- Requires Node.js server (same operational burden as Next.js)
- CRM dashboard is not SEO-sensitive (internal tool)
- Complex layout shifts during server/client hydration for real-time updates

Use if: Public-facing site with SEO importance and real-time requirements
```

### 4. Flutter/React Native (Mobile First)

```
Rejected because:
- Overengineered for current scope (web-only requirement)
- Slower initial development cycle
- Still needs backend (Supabase) anyway

Use if: Mobile offline access becomes requirement
```

---

## Implementation Details

### Supabase Client Configuration

Located in `/mnt/d/crm/misaron-crm - 복사본/lib/supabase.ts`:

```typescript
// 15-second timeout on all fetch operations
const fetchWithTimeout = (url: RequestInfo | URL, options?: RequestInit) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  return fetch(url, {
    ...options,
    signal: controller.signal,
  }).finally(() => clearTimeout(timeoutId));
};

// PKCE flow for secure browser-based auth
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
  global: { fetch: fetchWithTimeout },
});
```

### Key Configuration Rationale

- **PKCE Auth Flow**: Safely authenticates from browser without exposing client secret
- **15s Timeout**: Prevents hanging requests in poor network conditions
- **Auto-refresh**: Tokens refresh automatically; session persists across page reloads
- **Detect Session in URL**: Enables email confirmation flow for sign-ups

---

## References

### Code Files
- **Supabase config**: `/mnt/d/crm/misaron-crm - 복사본/lib/supabase.ts`
- **Service layer**: `/mnt/d/crm/misaron-crm - 복사본/services/customerService.ts`, `teamService.ts`
- **Transformers**: `/mnt/d/crm/misaron-crm - 복사본/services/transformers.ts`
- **React entry**: `/mnt/d/crm/misaron-crm - 복사본/App.tsx`

### External References
- [Supabase Realtime Documentation](https://supabase.com/docs/guides/realtime)
- [Supabase Row-Level Security](https://supabase.com/docs/guides/auth/row-level-security)
- [React + Vite Quick Start](https://vitejs.dev/guide/)
- [React Router v6 HashRouter](https://reactrouter.com/en/main/router-components/hash-router)
- [PKCE Flow](https://supabase.com/docs/guides/auth/social-auth#understand-oauth-flow)

---

## Related ADRs

- **ADR-003**: RBAC Strategy (leverages Supabase RLS)
- **ADR-004**: Realtime Pattern (depends on Supabase postgres_changes)
- **ADR-005**: HashRouter (routing strategy for this stack)
