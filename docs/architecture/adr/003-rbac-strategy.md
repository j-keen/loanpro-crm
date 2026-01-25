# ADR-003: Multi-Layer Role-Based Access Control (RBAC)

**Status:** Accepted

**Date:** 2025-01-26

**Authors:** LoanPro CRM Development Team

---

## Context

LoanPro CRM has three user roles with distinct permissions:
- **Admin**: Full system access, manage all teams and customers
- **Manager**: Manage their own team, view/assign team's customers, create Staff members
- **Staff**: View only their assigned customers, add memos/history

Without a systematic RBAC strategy, the team faced:
- Permission checks scattered across components (hard to audit)
- Database wasn't enforcing constraints (compromised data if UI bypassed)
- No single source of truth for "what can role X do?"
- Difficult to extend with new roles or permissions

---

## Decision

**Implement Multi-Layer RBAC via Permission Definition + App Filtering + UI Gating + Database RLS**

### Layer 1: Permission Definition

**Location**: `/mnt/d/crm/misaron-crm - 복사본/utils/permissions.ts`

Central role-to-permission mapping:

```typescript
const ROLE_PERMISSIONS: Record<'Admin' | 'Manager' | 'Staff', Permission[]> = {
  Admin: [
    'customer:view-all',
    'customer:delete',
    'customer:assign',
    'team:view-all',
    'team:manage',
    'member:create',
    'member:edit',
    'member:delete',
    'landing:manage',
    'admin:access',
  ],
  Manager: [
    'customer:view-all',  // Actually filtered to own team in app layer
    'customer:assign',
    'team:view-own',
    'member:create',      // Only Staff in own team
    'member:edit',
    'member:delete',
    'landing:manage',
  ],
  Staff: [
    'customer:view-own',  // Only assigned customers
  ],
};
```

### Permission Types

Defined in `types.ts`:

```typescript
export type Permission =
  | 'customer:view-all'      // View all customers
  | 'customer:view-own'      // View only assigned customers
  | 'customer:delete'        // Delete customers
  | 'customer:assign'        // Change customer assignment
  | 'team:view-all'          // View all teams
  | 'team:view-own'          // View only own team
  | 'team:manage'            // Create/delete teams
  | 'member:create'          // Add team members
  | 'member:edit'            // Modify team members
  | 'member:delete'          // Remove team members
  | 'landing:manage'         // Manage landing templates
  | 'admin:access';          // Access admin tools
```

### Layer 2: App-Level Filtering

**Location**: `/mnt/d/crm/misaron-crm - 복사본/App.tsx` (AppLayout component)

After role is determined, data is filtered before passing to child components:

```typescript
// Line 240-264 in App.tsx
const filteredCustomers = useMemo(() => {
  if (isStaff && profile) {
    // Staff: only their assigned customers
    return customers.filter(c => c.assignedMemberId === profile.id);
  }
  if (isManager && profile) {
    // Manager: only their team's customers
    return customers.filter(c => c.assignedTeamId === profile.teamId);
  }
  return customers;  // Admin: all customers
}, [customers, profile, isStaff, isManager]);

const filteredTeams = useMemo(() => {
  if (isManager && profile) {
    return teams.filter(t => t.id === profile.teamId);  // Manager: own team
  }
  return teams;  // Admin: all teams
}, [teams, profile, isManager]);

const filteredTemplates = useMemo(() => {
  if (isManager && profile) {
    return templates.filter(t => t.teamId === profile.teamId);
  }
  return templates;  // Admin: all templates
}, [templates, profile, isManager]);
```

### Layer 3: UI-Level Permission Gating

Components check permissions before rendering sensitive UI:

```typescript
// Example from App.tsx navigation
const canAccessLandingManagement = isAdmin || isManager;
const canAccessAdminTools = isAdmin;

// Render conditionally
{canAccessLandingManagement && (
  <NavLink to="/landing-mgmt" label="랜딩관리" />
)}
{canAccessAdminTools && (
  <NavLink to="/admin" label="관리자" />
)}
```

Permission helper functions in `utils/permissions.ts`:

```typescript
export function hasPermission(profile: TeamMember | null, permission: Permission): boolean {
  if (!profile) return false;
  return ROLE_PERMISSIONS[profile.role]?.includes(permission) ?? false;
}

export function canViewCustomer(profile: TeamMember | null, customerAssignedMemberId?: string): boolean {
  if (!profile) return false;
  if (hasPermission(profile, 'customer:view-all')) return true;
  if (hasPermission(profile, 'customer:view-own')) {
    return customerAssignedMemberId === profile.id;
  }
  return false;
}

export function canManageTeam(profile: TeamMember | null, targetTeamId: string): boolean {
  if (!profile) return false;
  if (profile.role === 'Admin') return true;
  if (profile.role === 'Manager') return profile.teamId === targetTeamId;
  return false;
}

export function canCreateMember(
  profile: TeamMember | null,
  targetTeamId: string,
  targetRole: 'Admin' | 'Manager' | 'Staff'
): boolean {
  if (!profile) return false;
  if (profile.role === 'Admin') return true;
  if (profile.role === 'Manager') {
    return profile.teamId === targetTeamId && targetRole === 'Staff';  // Manager can only add Staff
  }
  return false;
}
```

### Layer 4: Database Row-Level Security (RLS)

**Critical for `activity_logs` table** — enforces at database level:

```sql
-- Admin can view all logs
CREATE POLICY "Admin views all logs"
  ON activity_logs FOR SELECT
  USING (auth.jwt() ->> 'role' = 'Admin');

-- Manager views only their team's logs
CREATE POLICY "Manager views own team logs"
  ON activity_logs FOR SELECT
  USING (
    auth.jwt() ->> 'role' = 'Manager'
    AND team_id = (
      SELECT team_id FROM team_members
      WHERE auth_user_id = auth.uid()
    )
  );

-- Staff views only their own actions
CREATE POLICY "Staff views own actions"
  ON activity_logs FOR SELECT
  USING (
    auth.jwt() ->> 'role' = 'Staff'
    AND auth_user_id = auth.uid()
  );
```

**Note on `customers` table**: Does NOT have RLS policies (relies on app-layer filtering) because:
- Filtering logic is complex (based on `assignedMemberId`, not just `team_id`)
- App layer must serialize full customer list anyway (for bulk operations, dashboard KPIs)
- RLS would require creating views or dynamic policies (more complex)

---

## Permission Matrix

| Action | Admin | Manager | Staff |
|--------|-------|---------|-------|
| **Customers** |
| View all | ✓ | ✓ (filtered to team) | ✗ |
| View own | ✓ | ✓ (team) | ✓ (assigned) |
| Create | ✓ | ✓ | ✗ |
| Update | ✓ | ✓ | ✗ |
| Delete | ✓ | ✗ | ✗ |
| Assign/reassign | ✓ | ✓ (team) | ✗ |
| **Teams** |
| View all | ✓ | ✗ | ✗ |
| View own | ✓ | ✓ | ✗ |
| Create | ✓ | ✗ | ✗ |
| Delete | ✓ | ✗ | ✗ |
| **Team Members** |
| Create | ✓ (any role) | ✓ (Staff only, own team) | ✗ |
| Edit | ✓ | ✓ (own team) | ✗ |
| Delete | ✓ | ✓ (own team) | ✗ |
| **Landing Templates** |
| View | ✓ | ✓ (own team) | ✗ |
| Create | ✓ | ✓ (own team) | ✗ |
| Edit | ✓ | ✓ (own team) | ✗ |
| Delete | ✓ | ✓ (own team) | ✗ |
| **Admin Tools** |
| Access | ✓ | ✗ | ✗ |
| CSV export | ✓ | ✗ | ✗ |

---

## Consequences

### Positive

1. **Defense in Depth**: Multiple layers mean compromising one layer doesn't expose data:
   - If UI permission check fails, app filter blocks access
   - If app filter bypassed, RLS at DB prevents data leak

2. **Single Source of Truth**: `ROLE_PERMISSIONS` in one file defines all permissions. Audit easily by reading one object.

3. **Extensible**: Adding new permission (e.g., `customer:export`) requires:
   - Add to `Permission` type
   - Add to relevant roles in `ROLE_PERMISSIONS`
   - Use in components via `hasPermission()`

4. **Maintainable**: Permission helpers in `utils/permissions.ts` are pure functions—easy to test.

5. **Clear Semantics**: `canCreateMember()`, `canManageTeam()` etc. read naturally in code vs. boolean `isManager && ...`

### Negative

1. **Complexity**: Four layers increase cognitive load when debugging permission issues. Must trace through: Definition → App filter → UI gate → DB RLS.

2. **Inconsistency Risk**: App filtering can be bypassed if developer forgets to apply `useMemo` filter. DB RLS is guaranteed, but not comprehensive (only `activity_logs`).

3. **Code Duplication**: Permission logic partially duplicated in:
   - `ROLE_PERMISSIONS` (definition)
   - Permission helper functions
   - Component-level `useMemo` filters

   Keeping all in sync is manual.

4. **Incomplete DB Coverage**: `customers` table lacks RLS, creating security blind spot if app layer is bypassed. Mitigated by app-layer filtering, but not ideal.

5. **Performance**: `useMemo` filters on large datasets (10,000+ customers) may be slow. Might need pagination/querying server-side instead.

---

## Trade-offs

| Concern | Our Choice | Why | Alternative Cost |
|---------|-----------|-----|-------------------|
| **DB enforcement vs. App convenience** | Partial RLS (only activity_logs) | Complex permission logic (assignedMemberId) hard to enforce in SQL | Full RLS would need 10+ policies, views, or materialized data |
| **Single role vs. Multiple permissions** | Single role (Admin/Manager/Staff) | Simpler mental model, matches org structure | Multiple independent permissions harder to reason about |
| **Filtering at fetch vs. render** | Filter in App.tsx (React) | Client-side—fast, no extra network calls | Server-side would require 3 separate API queries per view |

---

## Implementation Details

### Adding a New Role

**Scenario: Add "Supervisor" role with limited manager abilities**

1. **Update `TeamMember` type** in `types.ts`:
   ```typescript
   export interface TeamMember {
     // ...
     role: 'Admin' | 'Manager' | 'Staff' | 'Supervisor';  // Add here
   }
   ```

2. **Update `ROLE_PERMISSIONS`** in `utils/permissions.ts`:
   ```typescript
   Supervisor: [
     'customer:view-all',
     'team:view-own',
     'member:edit',     // Can edit, but not delete
     'landing:manage',
   ],
   ```

3. **Update UI gating** in `App.tsx`:
   ```typescript
   const canAccessTeamManagement = isAdmin || isManager || isSupervisor;
   ```

4. **Update DB RLS** if needed (new policies for Supervisor)

5. **Test**: Permission helper functions automatically work with new role

### Testing Permission Logic

Example unit test:

```typescript
import { hasPermission, canManageTeam } from '../utils/permissions';

describe('RBAC', () => {
  it('Admin can manage any team', () => {
    const admin: TeamMember = { role: 'Admin', teamId: 'team1', ... };
    expect(canManageTeam(admin, 'team2')).toBe(true);
  });

  it('Manager can only manage own team', () => {
    const manager: TeamMember = { role: 'Manager', teamId: 'team1', ... };
    expect(canManageTeam(manager, 'team1')).toBe(true);
    expect(canManageTeam(manager, 'team2')).toBe(false);
  });
});
```

---

## References

### Code Files
- **Permission definition**: `/mnt/d/crm/misaron-crm - 복사본/utils/permissions.ts` (~130 lines)
- **App filtering**: `/mnt/d/crm/misaron-crm - 복사본/App.tsx` (lines 232-264)
- **Type definitions**: `/mnt/d/crm/misaron-crm - 복사본/types.ts` (lines 109-122)
- **RLS policies**: Supabase Dashboard > SQL Editor (activity_logs table)

### External References
- [Supabase Row-Level Security Docs](https://supabase.com/docs/guides/auth/row-level-security)
- [Permission-Based vs. Role-Based Access Control](https://auth0.com/blog/role-based-access-control-rbac-and-role-based-access-control-vs-attribute-based-access-control-abac/)
- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

---

## Related ADRs

- **ADR-001**: Tech Stack (Supabase RLS enables this strategy)
- **ADR-002**: Transformer Pattern (transformers handle permission-filtered data)
