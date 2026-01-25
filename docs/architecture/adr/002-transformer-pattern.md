# ADR-002: Transformer Pattern for Data Mapping

**Status:** Accepted

**Date:** 2025-01-26

**Authors:** LoanPro CRM Development Team

---

## Context

The codebase uses PostgreSQL as the database with `snake_case` column naming convention (following SQL standards), while the React/TypeScript application uses `camelCase` property naming (following JavaScript conventions).

Without a systematic mapping strategy, the team faced:
- Scattered conversion logic throughout components and services
- High risk of field mismatches (e.g., `birth_date` vs `birthDate`)
- Difficult to maintain when adding new fields
- No single source of truth for DB ↔ App schema relationship
- Hard to test field transformations in isolation

---

## Decision

**Implement a Transformer Pattern via `/services/transformers.ts`**

All data conversions between database (`snake_case`, DB-specific types) and application (`camelCase`, domain types) flow through explicit transformer functions.

### Pattern Structure

```typescript
// DB types (snake_case, match DB schema exactly)
export interface DbCustomer {
  id: string;
  phone: string;
  birth_date: string | null;
  existing_loan_amount: number;
  is_duplicate: boolean;
  original_id: string | null;
  created_at: string;
  updated_at: string;
  // ... more fields
}

// App types (camelCase, domain model)
export interface Customer {
  id: string;
  phone: string;
  birthDate: string;  // nullable in DB → non-nullable string in app
  existingLoanAmount: number;
  isDuplicate: boolean;
  originalId?: string;  // null in DB → optional in app
  createdAt: string;
  updatedAt: string;
  // ... more fields
}

// Transformation functions
export function dbToCustomer(db: DbCustomer, history: DbHistoryLog[] = [], memos: DbMemo[] = []): Customer {
  return {
    id: db.id,
    phone: db.phone,
    birthDate: db.birth_date || '',        // null → empty string
    existingLoanAmount: db.existing_loan_amount,
    isDuplicate: db.is_duplicate,
    originalId: db.original_id || undefined,  // null → undefined
    // ... map all fields
  };
}

export function customerToDb(customer: Customer): Omit<DbCustomer, 'id' | 'created_at' | 'updated_at'> {
  return {
    phone: customer.phone,
    birth_date: customer.birthDate || null,        // empty string → null
    existing_loan_amount: customer.existingLoanAmount,
    is_duplicate: customer.isDuplicate,
    original_id: customer.originalId || null,  // undefined → null
    // ... map all fields
  };
}
```

### Coverage

Location: `/mnt/d/crm/misaron-crm - 복사본/services/transformers.ts`

Supported entities:

| Entity | DB Type | App Type | Transformer Pair |
|--------|---------|----------|------------------|
| Customer | `DbCustomer` | `Customer` | `dbToCustomer` ↔ `customerToDb` |
| Team | `DbTeam` | `Team` | `dbToTeam` (read-only) |
| Team Member | `DbTeamMember` | `TeamMember` | `dbToTeamMember` ↔ `teamMemberToDb` |
| History Log | `DbHistoryLog` | `HistoryLog` | `dbToHistoryLog` |
| Memo | `DbMemo` | `Memo` | `dbToMemo` |
| Activity Log | `DbActivityLog` | `ActivityLog` | `dbToActivityLog` ↔ `activityLogToDb` |
| Notification | `DbNotification` | `Notification` | `dbToNotification` ↔ `notificationToDb` |

### Null Handling Rules

Explicit rules ensure consistency across all transformations:

| DB Value | App Value | Rationale |
|----------|-----------|-----------|
| `NULL` (string field) | `''` (empty string) | Simplifies UI rendering; no null-checks needed |
| `NULL` (relation field, e.g., `assigned_member_id`) | `undefined` (optional property) | Distinguishes "no assignment" from "empty data" |
| `null` (Enum field) | Encoded as string | DB always has an enum value; app assumes it |
| `0` (numeric) | `0` | Numbers never null in app; DB enforces constraints |

### Bidirectional Transformation

All "write" transformers include reverse mapping for consistency:

```typescript
// Forward: DB → App (READ)
export function dbToCustomer(db: DbCustomer): Customer { ... }

// Reverse: App → DB (WRITE)
export function customerToDb(customer: Customer): Omit<DbCustomer, 'id' | 'created_at' | 'updated_at'> { ... }
```

Reverse transformers omit auto-generated fields (`id`, `created_at`, `updated_at`) since the database generates them.

---

## Consequences

### Positive

1. **Single Source of Truth**: One file defines all field mappings. Changes to DB schema immediately cascade to app without scattered edits.

2. **Maintainability**: Adding a new column:
   - Update `DbCustomer` interface
   - Update `Customer` interface
   - Add mapping in `dbToCustomer()` and `customerToDb()`
   - One clear place to make changes

3. **Testability**: Transformers are pure functions—easy to unit test with fixtures. See `/tests/unit/transformers.test.ts`.

4. **Type Safety**: TypeScript enforces all DB fields are mapped (no accidental field drops). Reverse mapping ensures round-trip consistency.

5. **Consistency**: Every component uses the same mapping rules. No inconsistencies where one component treats `null` as `''` and another as `undefined`.

6. **Documentation**: Interface definitions serve as schema documentation without separate docs.

### Negative

1. **Extra Layer**: Every DB read/write goes through transformers, adding minor performance overhead (microseconds, negligible for typical CRM).

2. **Maintenance Burden**: When adding new entities, must write both transformers (DB→App and App→DB). Can't forget.

3. **Null Handling Complexity**: Explicit rules (null → empty string vs. null → undefined) require coordination across team. Easy to apply rule inconsistently.

4. **Not Automatic**: Manual transformer functions (not auto-generated like ORMs). Potential for human error in mapping.

---

## Trade-offs

| Aspect | Our Choice | Alternative |
|--------|-----------|-------------|
| **Flexibility vs. Automation** | Manual transformers | Auto-generate with ORM (Prisma) |
| | Reason: Full control over null handling, testable, lightweight | Reason: Less code, but adds ORM complexity |
| **Null strategy vs. Optional fields** | Null → empty string (strings) / undefined (relations) | Null → undefined everywhere |
| | Reason: Cleaner UI rendering, explicit "no assignment" state | Reason: Simpler rules, but requires null-checks in UI |

---

## Implementation Details

### Usage in Services

Services call transformers after Supabase API responses:

```typescript
// customerService.ts
export async function fetchCustomers(): Promise<Customer[]> {
  const { data: customers } = await supabase.from('customers').select('*');
  const { data: history } = await supabase.from('customer_history').select('*');
  const { data: memos } = await supabase.from('customer_memos').select('*');

  // Transform all at once
  return customers.map((c: DbCustomer) =>
    dbToCustomer(c, history.filter(h => h.customer_id === c.id), ...)
  );
}
```

### Usage in Hooks

Hooks receive already-transformed data and pass it to components:

```typescript
// useCustomers.ts
const loadCustomers = async () => {
  const data = await fetchCustomers();  // Already Customer[], not DbCustomer[]
  setCustomers(data);  // Type-safe
};
```

### Adding a New Field

**Scenario: Add `phone_verified: boolean` column to customers table**

1. **Database**: Add column via migration (already done)

2. **Transformers** (`/services/transformers.ts`):
   ```typescript
   export interface DbCustomer {
     // ... existing fields
     phone_verified: boolean;  // Add here
   }

   export interface Customer {
     // ... existing fields
     phoneVerified: boolean;  // Add here
   }

   export function dbToCustomer(db: DbCustomer, ...): Customer {
     return {
       // ... existing mappings
       phoneVerified: db.phone_verified,  // Add here
     };
   }

   export function customerToDb(customer: Customer): ... {
     return {
       // ... existing mappings
       phone_verified: customer.phoneVerified,  // Add here
     };
   }
   ```

3. **Tests**: Update `/tests/unit/transformers.test.ts` with new field

4. **UI**: Components automatically get `customer.phoneVerified` (TypeScript enforces)

---

## References

### Code Files
- **Main transformers**: `/mnt/d/crm/misaron-crm - 복사본/services/transformers.ts` (~310 lines)
- **Tests**: `/tests/unit/transformers.test.ts`
- **DB types**: `types.ts` (interfaces like `Customer`, `DbCustomer`)

### Related Patterns
- **Adapter Pattern**: Transformers act as adapters between external (DB) and internal (App) interfaces
- **Repository Pattern**: Could be combined with transformers for even cleaner data access

### External References
- [Transformation patterns in data access layers](https://refactoring.guru/design-patterns/adapter)
- [TypeScript Type Mapping](https://www.typescriptlang.org/docs/handbook/2/mapped-types.html)

---

## Related ADRs

- **ADR-001**: Tech Stack (Supabase context for transformer usage)
- **ADR-003**: RBAC Strategy (transformers handle `ActivityLog` permission filtering)
