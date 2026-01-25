# LoanPro CRM - Architecture Diagrams

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Data Flow - Customer CRUD](#data-flow---customer-crud)
3. [RBAC Permission Flow](#rbac-permission-flow)
4. [Component Hierarchy](#component-hierarchy)
5. [State Management Pattern](#state-management-pattern)

---

## Architecture Overview

This diagram shows the complete layered architecture of LoanPro CRM, from the presentation layer down to the Supabase backend.

```mermaid
graph TD
    subgraph Presentation["Presentation Layer (UI Components)"]
        A["App.tsx<br/>(Router & Layout)"]
        B["Dashboard"]
        C["CustomerList"]
        D["TeamManagement"]
        E["LandingManagement"]
        F["AdminTools"]
        G["LandingPage<br/>(Public)"]
    end

    subgraph Context["Context Layer"]
        H["AuthContext<br/>(useAuthContext)"]
    end

    subgraph Hooks["Custom Hooks Layer"]
        I["useAuth"]
        J["useCustomers"]
        K["useTeams"]
        L["useLandingTemplates"]
        M["useGlobalSettings"]
        N["useNotices"]
        O["useActivityLogs"]
    end

    subgraph Services["Service Layer"]
        P["customerService"]
        Q["teamService"]
        R["landingTemplateService"]
        S["notificationService"]
        T["activityLogService"]
        U["globalSettingsService"]
    end

    subgraph Transformers["Data Transformation"]
        V["transformers.ts<br/>(snake_case ↔ camelCase)"]
    end

    subgraph Backend["Backend & Database"]
        W["Supabase Client<br/>(lib/supabase.ts)"]
        X["PostgreSQL<br/>- customers<br/>- teams<br/>- team_members<br/>- activity_logs<br/>- notices"]
        Y["Realtime Channels<br/>(WebSocket)"]
        Z["Edge Functions<br/>- create-team-member-auth<br/>- reset-team-member-password"]
    end

    A -->|imports| B
    A -->|imports| C
    A -->|imports| D
    A -->|imports| E
    A -->|imports| F
    A -->|imports| G
    A -->|uses| H
    A -->|calls| J
    A -->|calls| K
    A -->|calls| L
    A -->|calls| M

    H -->|provides auth| I

    J -->|calls| P
    K -->|calls| Q
    L -->|calls| R
    M -->|calls| U
    N -->|calls| S
    O -->|calls| T

    P -->|uses| V
    Q -->|uses| V
    R -->|uses| V
    S -->|uses| V
    T -->|uses| V
    U -->|uses| V

    V -->|transforms| W

    W -->|queries/updates| X
    W -->|subscribes to| Y
    W -->|invokes| Z

    X -.->|notifies via| Y
    Y -->|broadcasts| J
    Y -->|broadcasts| K
    Y -->|broadcasts| L

    style A fill:#e1f5ff
    style Presentation fill:#b3e5fc
    style H fill:#fff3e0
    style Hooks fill:#f3e5f5
    style Services fill:#e8f5e9
    style Transformers fill:#fce4ec
    style Backend fill:#eceff1
```

### Key Points

**Presentation Layer**: React components handle UI rendering and user interactions. All components are organized by feature (Dashboard, CustomerList, etc.).

**Context Layer**: `AuthContext` provides global authentication state and user profile information to all authenticated components.

**Custom Hooks**: Encapsulate business logic for each domain:
- `useAuth` - Authentication state and methods
- `useCustomers` - Customer data management with Realtime subscriptions
- `useTeams` - Team structure and member management
- `useLandingTemplates` - Landing page template management
- `useGlobalSettings` - Site-wide settings and branding
- `useNotices` - Announcement management
- `useActivityLogs` - Audit trail and activity tracking

**Service Layer**: Low-level Supabase operations. Each service module handles:
- Database queries and mutations
- Realtime subscriptions
- Business logic specific to that domain

**Transformers**: Central location for converting between database `snake_case` format and application `camelCase` format.

**Backend**: Supabase provides:
- PostgreSQL database with RLS policies
- Realtime channels for live data synchronization
- Edge Functions for secure operations (user creation, password reset)

---

## Data Flow - Customer CRUD

This sequence diagram shows how data flows through the system when creating, updating, or receiving updates to customer records.

```mermaid
sequenceDiagram
    actor User
    participant UI as UI Component
    participant Hook as useCustomers Hook
    participant Service as customerService
    participant DB as Supabase<br/>PostgreSQL
    participant RT as Realtime<br/>Channel
    participant OtherUI as Other Components<br/>useCustomers

    rect rgb(200, 220, 255)
    Note over User,OtherUI: CREATE FLOW
    User->>UI: Click "Add Customer"
    UI->>Hook: addCustomer(customer)
    Hook->>Service: addCustomerService(customer)
    Service->>Service: customerToDb(transform)
    Service->>DB: INSERT INTO customers
    DB->>DB: Check duplicate by phone
    DB->>RT: Broadcast INSERT event
    RT->>Hook: Realtime payload
    Hook->>Hook: trackMutation(id)
    Hook->>Hook: Update state optimistically
    Service-->>UI: return success
    end

    rect rgb(200, 255, 220)
    Note over User,OtherUI: UPDATE FLOW with Optimistic Update
    User->>UI: Edit customer form
    UI->>Hook: updateCustomer(customer)
    Hook->>Hook: setCustomers[updated]<br/>(optimistic)
    Hook->>Service: updateCustomerService(customer)
    Service->>Service: customerToDb(transform)
    Service->>DB: UPDATE customers
    DB->>RT: Broadcast UPDATE event
    RT->>Hook: Realtime payload
    Hook->>Hook: Skip? Check recentMutationsRef
    Note over Hook: If own mutation:<br/>Skip refetch
    Hook->>Hook: State already updated<br/>(from optimistic)
    Service-->>UI: return success
    end

    rect rgb(255, 220, 200)
    Note over User,OtherUI: EXTERNAL CHANGE DETECTION
    DB->>DB: Another user updates<br/>customer
    DB->>RT: Broadcast UPDATE event
    RT->>Hook: Realtime payload
    Hook->>Hook: Check recentMutationsRef
    Note over Hook: Entity ID not in<br/>recent mutations
    Hook->>Hook: Full data reload
    Hook->>Service: fetchCustomers()
    Service->>DB: SELECT * FROM customers
    DB-->>Service: Complete customer data
    Service->>Hook: Return updated list
    Hook->>Hook: setCustomers(newData)
    Hook->>OtherUI: State updated
    OtherUI->>OtherUI: Re-render with new data
    end
```

### Implementation Details

**Optimistic Updates**: When updating a customer, the UI immediately reflects the change in `setCustomers()` state before the server confirms. This provides instant user feedback.

**Duplicate Detection**: The `phone` field is UNIQUE in the database. When adding a customer, if a duplicate is found, the system marks the new record as `is_duplicate = true` and links it to the original via `original_id`.

**Mutation Tracking**: The hook maintains `recentMutationsRef` to track IDs of customers just mutated by the current user. When a Realtime event arrives for that ID within 2 seconds, the hook skips the refetch (assuming the optimistic update is current).

**Realtime Subscription**: The hook calls `subscribeCustomerUpdates()` once on mount. This opens a WebSocket channel to `public:customers` that broadcasts all INSERT, UPDATE, DELETE events. The callback evaluates each event and either:
1. Skips it (own recent mutation)
2. Triggers full refetch (external change)

---

## RBAC Permission Flow

This diagram shows how role-based access control flows through the application, from authentication to data filtering and UI gating.

```mermaid
graph TD
    A["User Login"] -->|Supabase Auth| B["Retrieve Auth User<br/>+ TeamMember Profile"]
    B -->|In useAuth| C["Determine Role<br/>Admin | Manager | Staff"]

    C -->|Passed to App.tsx| D["Calculate Permissions<br/>in AppLayout"]
    D -->|isAdmin?| E["Can manage all"]
    D -->|isManager?| F["Can manage own team"]
    D -->|isStaff?| G["Can view own only"]

    E -->|filteredCustomers| H["All customers shown"]
    F -->|filteredCustomers| I["Own team customers<br/>assigned_team_id = profile.teamId"]
    G -->|filteredCustomers| J["Own customers only<br/>assigned_member_id = profile.id"]

    D -->|Route gating| K["Route Access Check"]
    K -->|isManager || isAdmin| L["/landing-mgmt"]
    K -->|isManager || isAdmin| M["/team"]
    K -->|isAdmin only| N["/admin"]
    K -->|all roles| O["/customers<br/>/dashboard"]

    K -->|Navigate away if denied| P["Redirect to /"]

    D -->|UI button gating| Q["Permission Checks<br/>in Components"]
    Q -->|hasPermission<br/>customer:delete| R["Show Delete Button<br/>Only for Admin"]
    Q -->|canManageTeam<br/>profile.teamId| S["Show Edit Button<br/>Managers see own team"]

    subgraph Database["Database RLS"]
        T["activity_logs table"]
        T -->|Admin| U["View all logs"]
        T -->|Manager| V["View own team's logs"]
        T -->|Staff| W["View own actions only"]
    end

    D -.->|system also enforces| Database

    style A fill:#e3f2fd
    style C fill:#fff3e0
    style H fill:#c8e6c9
    style I fill:#fff9c4
    style J fill:#ffccbc
    style R fill:#ffebee
```

### Permission Matrix

| Action | Admin | Manager | Staff |
|--------|-------|---------|-------|
| View all customers | ✓ | ✗ (own team only) | ✗ (own only) |
| Delete customers | ✓ | ✗ | ✗ |
| Assign customer | ✓ | ✓ (own team only) | ✗ |
| Manage team | ✓ | ✓ (own team) | ✗ |
| Manage landing templates | ✓ | ✓ (own team) | ✗ |
| Access admin tools | ✓ | ✗ | ✗ |
| View activity logs | ✓ (all) | ✓ (own team) | ✓ (own actions) |

### Implementation

**Authentication**: `useAuth()` hook calls Supabase Auth API. On successful login, it fetches the user's `TeamMember` profile from the database.

**Role Determination**: The `profile.role` field is set when the team member account is created. Valid roles: Admin, Manager, Staff.

**Data Filtering**: In `App.tsx` (AppLayout component), `useMemo` creates filtered arrays:
```typescript
const filteredCustomers = useMemo(() => {
  if (isStaff && profile) return customers.filter(c => c.assignedMemberId === profile.id);
  if (isManager && profile) return customers.filter(c => c.assignedTeamId === profile.teamId);
  return customers;  // Admin sees all
}, [customers, profile, isStaff, isManager]);
```

**Route Gating**: The AppLayout component gates route access using route guards with conditional `<Route>` elements and `<Navigate>` redirects.

**UI Gating**: Components import `hasPermission()` and `canManageTeam()` from `utils/permissions.ts` to conditionally render buttons and menu items.

**Database RLS**: Supabase Row-Level Security policies enforce permissions at the database level for `activity_logs` table, ensuring no user can view data they shouldn't via direct API calls.

---

## Component Hierarchy

This diagram shows the tree structure of React components from the root down through pages and sub-components.

```mermaid
graph TD
    A["index.tsx<br/>ReactDOM Mount"] -->|renders| B["App.tsx<br/>Providers Setup"]

    B -->|Provider: AuthProvider| C["AuthContext"]
    B -->|Provider: HashRouter| D["Router"]

    D -->|routes| E["AppContent<br/>Auth Gate"]
    E -->|Not authenticated| F["Login"]
    E -->|Authenticated| G["AuthenticatedApp<br/>Data Hooks"]

    G -->|calls useCustomers| G1["useCustomers"]
    G -->|calls useTeams| G2["useTeams"]
    G -->|calls useLandingTemplates| G3["useLandingTemplates"]
    G -->|calls useGlobalSettings| G4["useGlobalSettings"]

    G -->|renders| H["AppLayout<br/>RBAC Filter & Routes"]

    H -->|computed| H1["filteredCustomers"]
    H -->|computed| H2["filteredTeams"]
    H -->|computed| H3["filteredTemplates"]

    H -->|Router Branch 1| I["Dashboard"]
    I -->|sub-components| I1["KPICard"]
    I -->|sub-components| I2["StatsTable"]
    I -->|sub-components| I3["NoticeBoard"]
    I -->|sub-components| I4["ActivityFeed"]
    I -->|sub-components| I5["AlertPanel"]
    I -->|sub-components| I6["UrgentNoticeModal"]

    H -->|Router Branch 2| J["CustomerList"]
    J -->|sub-components| J1["FilterToolbar"]
    J -->|sub-components| J2["BulkActionBar"]
    J -->|sub-components| J3["SortableTable"]
    J -->|sub-components| J4["Pagination"]
    J -->|modals| J5["CustomerDetailModal"]
    J -->|modals| J6["ColorSettingsModal"]

    H -->|Router Branch 3| K["LandingManagement<br/>Manager+Admin only"]
    K -->|sub-components| K1["TemplateCard"]
    K -->|sub-components| K2["SourceStatistics"]
    K -->|sub-components| K3["LandingURLTab"]
    K -->|modals| K4["TemplateModal"]

    H -->|Router Branch 4| L["TeamManagement<br/>Manager+Admin only"]
    L -->|sub-components| L1["TeamList"]
    L -->|sub-components| L2["MemberDragDrop<br/>@dnd-kit"]
    L -->|modals| L3["TeamMemberModal"]

    H -->|Router Branch 5| M["AdminTools<br/>Admin only"]
    M -->|sub-components| M1["CSVExport"]
    M -->|sub-components| M2["BulkImport"]

    H -->|Router Branch 6| N["LandingPage<br/>Public - No Auth"]
    N -->|form| N1["IntakeForm"]
    N -->|handles| N2["LandingPageWrapper<br/>async submission"]

    H -->|header| O["Header<br/>Navbar"]
    O -->|component| O1["NotificationCenter"]
    O -->|component| O2["UserProfile Badge"]

    H -->|drawer| P["MobileDrawer<br/>Mobile Menu"]

    style A fill:#e0e0e0
    style B fill:#e3f2fd
    style C fill:#fff3e0
    style D fill:#f3e5f5
    style G fill:#c8e6c9
    style H fill:#b2dfdb
    style F fill:#ffebee
    style I fill:#e1f5fe
    style J fill:#fce4ec
    style K fill:#f1f8e9
    style L fill:#ede7f6
    style M fill:#fbe9e7
    style N fill:#e0f2f1
```

### Component Organization

**Root Layer**:
- `index.tsx` - ReactDOM mount point
- `App.tsx` - Top-level component that sets up all providers (AuthProvider, HashRouter)

**Auth & Layout**:
- `AuthContext` - Global auth state provider
- `AppContent` - Checks authentication, routes to Login or AuthenticatedApp
- `AuthenticatedApp` - Loads all data hooks
- `AppLayout` - Main layout with header, sidebar, and route switching

**Pages** (Routed components):
- `Dashboard` - KPI cards, charts, activity feed
- `CustomerList` - Paginated table with filtering, sorting, bulk actions
- `LandingManagement` - Template CRUD for landing pages (Manager+Admin)
- `TeamManagement` - Team and member management with drag-drop (Manager+Admin)
- `AdminTools` - CSV export and bulk operations (Admin only)
- `LandingPage` - Public intake form (no authentication)
- `Login` - Authentication UI

**Header Components**:
- `Header` (in AppLayout) - Navigation bar with logo, menu, user profile
- `NotificationCenter` - Notice and notification display
- `MobileDrawer` - Mobile menu for small screens

**Shared UI**:
- `LoadingSpinner` - Loading state
- `ErrorMessage` - Error display with retry

---

## State Management Pattern

This sequence diagram shows how the custom hooks manage state, handle Realtime subscriptions, and implement optimistic updates.

```mermaid
sequenceDiagram
    participant Mount as Component Mount
    participant Hook as useCustomers Hook
    participant Ref as useRef Storage
    participant State as useState State
    participant Service as Service Functions
    participant RT as Realtime Subscription
    participant DB as Supabase

    rect rgb(230, 245, 255)
    Note over Mount,RT: INITIALIZATION PHASE
    Mount->>Hook: useCustomers()
    Hook->>Ref: Create mountedRef = true
    Hook->>Ref: Create fetchingRef = false
    Hook->>Ref: Create recentMutationsRef = Set()
    Hook->>State: setCustomers([])
    Hook->>State: setLoading(true)
    Hook->>State: setError(null)
    end

    rect rgb(245, 255, 230)
    Note over Mount,RT: INITIAL DATA LOAD (useEffect)
    Hook->>Hook: useEffect(() => ..., [])
    Hook->>Ref: mountedRef.current = true
    Hook->>Hook: loadCustomers()
    Hook->>Service: fetchCustomers()
    Service->>DB: SELECT * FROM customers...
    DB-->>Service: Complete customer data
    Service-->>Hook: Transformed data[]
    Hook->>Hook: if (mountedRef.current) { ... }
    Hook->>State: setCustomers(data)
    Hook->>State: setLoading(false)
    Hook->>State: setError(null)
    end

    rect rgb(255, 245, 230)
    Note over Mount,RT: REALTIME SUBSCRIPTION SETUP (useEffect)
    Hook->>Hook: useEffect(() => ..., [enableRealtime])
    Hook->>Service: subscribeCustomerUpdates(callback)
    Service->>RT: supabase.channel('public:customers')
    RT->>RT: .on('postgres_changes'...)
    RT->>RT: .subscribe()
    Service-->>Hook: RealtimeChannel
    Note over Hook: Channel listening for<br/>INSERT, UPDATE, DELETE
    end

    rect rgb(230, 255, 245)
    Note over Mount,RT: MUTATION WITH OPTIMISTIC UPDATE
    participant UI as UI Component
    UI->>Hook: updateCustomer(customer)
    Hook->>Hook: Current state read
    Hook->>Hook: trackMutation(id)<br/>Add to recentMutationsRef
    Hook->>Hook: setTimeout 2000ms<br/>Auto-cleanup
    Hook->>State: setCustomers<br/>(map to update)
    Note over State: UI UPDATES IMMEDIATELY
    UI->>UI: Re-render with new data
    Hook->>Service: updateCustomerService(customer)
    Service->>DB: UPDATE customers SET...
    DB-->>Service: OK
    Service-->>Hook: Promise resolve
    end

    rect rgb(255, 230, 245)
    Note over Mount,RT: REALTIME CHANGE EVENT HANDLING
    DB->>RT: Broadcast UPDATE event
    Note over RT: Other user updated<br/>this customer
    RT->>Hook: callback(payload)
    Hook->>Hook: const entityId = payload.new.id
    Hook->>Hook: Check recentMutationsRef.has(entityId)
    alt Own Recent Mutation
        Hook->>Hook: console.log('Skip own mutation')
        Note over Hook: State already updated<br/>from optimistic change
    else External Change
        Hook->>Hook: Full refetch needed
        Hook->>Service: fetchCustomers()
        Service->>DB: SELECT * FROM customers
        DB-->>Service: Complete data
        Service-->>Hook: Transformed data[]
        Hook->>State: setCustomers(newData)
        Note over UI: Re-render with<br/>fresh data from DB
    end
    end

    rect rgb(245, 230, 255)
    Note over Mount,RT: CLEANUP ON UNMOUNT
    Mount->>Hook: Component unmounts
    Hook->>Ref: mountedRef.current = false
    Hook->>Hook: return () => { mountedRef = false }
    Hook->>RT: Unsubscribe from channel
    Note over Hook: Prevents setState on<br/>unmounted component
    end
```

### Key Patterns Explained

**Ref Storage** (`useRef`):
- `mountedRef` - Tracks if component is still mounted. Prevents `setState` on unmounted components.
- `fetchingRef` - Guards against concurrent fetch calls. Only one `loadCustomers()` runs at a time.
- `recentMutationsRef` - Tracks IDs of recently mutated entities to avoid duplicate Realtime handling.

**State Variables** (`useState`):
- `customers` - The actual data array
- `loading` - Loading state (true during initial load)
- `error` - Error message (null if no error)

**Initialization** (first `useEffect` with empty deps):
- Sets `mountedRef.current = true`
- Calls `loadCustomers()` to fetch initial data
- Cleanup removes the mounted flag

**Realtime Subscription** (second `useEffect` with `[enableRealtime]` deps):
- Subscribes to `public:customers` channel via `subscribeCustomerUpdates()`
- Channel broadcasts INSERT, UPDATE, DELETE events
- Callback evaluates each event and either skips (own mutation) or refetches

**Optimistic Updates**:
- When `updateCustomer()` is called, state is updated immediately via `setCustomers()`
- User sees change instantly
- ID is tracked in `recentMutationsRef` with 2-second timeout
- When Realtime event arrives, if ID is in recent mutations, skip refetch
- If update fails on server, state might diverge (not handled in diagram - app assumes success)

**External Change Detection**:
- When Realtime event arrives for ID not in `recentMutationsRef`
- Full refetch triggered via `fetchCustomers()`
- New data replaces state completely
- All subscribed components re-render with fresh data

### Error Handling

The hook includes error guards:
- Checks `mountedRef.current` before calling `setState` (prevents memory leaks)
- Wraps fetch calls in try-catch, sets error state
- Has retry capability via `refetch()` function (called by ErrorMessage component)

---

## Related Documentation

- **[types.ts](/types.ts)** - TypeScript interfaces for all data models
- **[services/](/services/)** - Service layer for each domain
- **[utils/permissions.ts](/utils/permissions.ts)** - RBAC permission helpers
- **[CLAUDE.md](/CLAUDE.md)** - Project setup and conventions
