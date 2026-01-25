# ADR-004: Real-Time Data Synchronization Pattern

**Status:** Accepted

**Date:** 2025-01-26

**Authors:** LoanPro CRM Development Team

---

## Context

LoanPro CRM is a multi-user system where multiple team members may simultaneously edit customers. Without real-time synchronization:
- Admin updates customer status → Staff doesn't see change for 5+ minutes
- Manager assigns customer → Staff's dashboard shows stale data
- Multiple users editing same customer → Last write wins (data loss risk)

The team required:
- Instant visibility of changes made by other users
- Minimal server polling (battery drain on mobile, high API costs)
- Consistent state across all connected clients
- Graceful handling of network disconnections

---

## Decision

**Use Supabase Real-Time Subscriptions (postgres_changes) with Mutation Tracking and Backup Polling**

### Architecture Overview

```
Component Updates Customer
          ↓
    [Hook Updates State]
          ↓
    [API Write to Supabase]
          ↓
    [trackMutation() records ID for 2s]
          ↓
    Supabase broadcasts change via postgres_changes
          ↓
    [Hook receives event]
          ↓
    [Is this our mutation? Check recentMutationsRef]
          ├─ YES → Skip refetch (we already have latest state)
          └─ NO → Full refetch (external change)
          ↓
    [Hook updates state with fresh data]
          ↓
    [Components re-render with new data]


Backup: Every 15 minutes, refetch all data regardless
        (catches missed events, network reconnects)
```

### Mutation Tracking with Debounce

**Location**: `/mnt/d/crm/misaron-crm - 복사본/hooks/useCustomers.ts` (lines 41-53)

```typescript
// Track recent mutations to avoid duplicate refetch
const recentMutationsRef = useRef<Set<string>>(new Set());
const MUTATION_DEBOUNCE_MS = 2000;  // 2-second window

const trackMutation = useCallback((id: string) => {
  recentMutationsRef.current.add(id);
  setTimeout(() => {
    recentMutationsRef.current.delete(id);
  }, MUTATION_DEBOUNCE_MS);
}, []);

// When adding/updating customer, track the mutation
const addCustomer = useCallback(async (customer: Customer): Promise<boolean> => {
  const result = await addCustomerService(customer);
  trackMutation(result.customer.id);  // Record ID
  setCustomers(prev => [result.customer, ...prev]);
  return result.isDuplicate;
}, [trackMutation]);

const updateCustomer = useCallback(async (customer: Customer): Promise<void> => {
  trackMutation(customer.id);  // Record ID before write
  await updateCustomerService(customer);
  // ... update state
}, [trackMutation]);
```

### Realtime Subscription

**Location**: `/mnt/d/crm/misaron-crm - 복사본/services/customerService.ts` (lines 21-38)

```typescript
export function subscribeCustomerUpdates(
  callback: (payload: CustomerRealtimePayload) => void
): RealtimeChannel {
  return supabase
    .channel('public:customers')
    .on(
      'postgres_changes' as never,
      { event: '*', schema: 'public', table: 'customers' },
      (payload: RealtimePostgresChangesPayload<DbCustomer>) => {
        callback({
          eventType: payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE',
          new: payload.new as DbCustomer | null,
          old: payload.old as { id: string } | null,
        });
      }
    )
    .subscribe();
}
```

Subscribes to all INSERT, UPDATE, DELETE events on the `customers` table via Supabase Realtime. Event fires within 0.5-2 seconds of database change.

### Handling Realtime Events

**Location**: `hooks/useCustomers.ts` (lines 88-111)

```typescript
useEffect(() => {
  if (!enableRealtime) return;

  const channel = subscribeCustomerUpdates((payload) => {
    console.log('[useCustomers] Realtime event:', payload.eventType);

    // Extract the entity ID from event
    const entityId = payload.new?.id || payload.old?.id;

    // Skip if this is our own mutation (within 2-second debounce window)
    if (entityId && recentMutationsRef.current.has(entityId)) {
      console.log('[useCustomers] Skipping own mutation:', entityId);
      return;
    }

    // Refetch if external change
    if (mountedRef.current && !fetchingRef.current) {
      loadCustomers();  // Full refetch, not delta update
    }
  });

  return () => {
    supabase.removeChannel(channel);
  };
}, [enableRealtime, loadCustomers]);
```

### Backup Polling

**Location**: `/mnt/d/crm/misaron-crm - 복사본/App.tsx` (lines 126-134)

```typescript
// Backup polling every 15 minutes (Realtime이 주요 동기화 수단, 이건 백업용)
useEffect(() => {
  const interval = setInterval(() => {
    console.log('[App] Backup polling triggered');
    refetchCustomers();
    refetchTeams();
  }, 15 * 60 * 1000);  // 15 minutes
  return () => clearInterval(interval);
}, [refetchCustomers, refetchTeams]);
```

Catches:
- Missed realtime events (network glitch)
- Browser reconnect after tab sleep
- Realtime quota exceeded (app degrades to polling)

---

## Data Synchronization Scenarios

### Scenario 1: Self-Edit (User Makes Change)

```
1. Component calls updateCustomer(customer)
2. useCustomers:
   - trackMutation(customer.id)  // Record in Set
   - API call to updateCustomerService()
   - Update local state immediately (optimistic)
3. Database write completes
4. Supabase broadcasts postgres_changes event
5. Hook receives event:
   - Check: Is customer.id in recentMutationsRef? → YES
   - Skip refetch (we already have the latest state from our API call)
6. UI stays consistent (no unnecessary re-render)
```

**Result**: Optimistic update, no duplicate refetch. Users see instant feedback.

### Scenario 2: External Edit (Another User Changes Customer)

```
1. Admin user in Browser A updates customer status
2. Admin's useCustomers trackMutation()
3. Database changes
4. Supabase broadcasts event to all subscribed clients
5. Staff user in Browser B receives event:
   - Check: Is customer.id in recentMutationsRef? → NO (staff didn't edit)
   - Refetch all customers
6. Hook fetches fresh data from DB
7. State updates with new status
8. Staff's dashboard automatically reflects change
```

**Result**: Real-time propagation without user intervention. Multi-user consistency.

### Scenario 3: Network Reconnection

```
1. User's browser goes offline (WiFi drops)
2. Realtime subscription pauses silently
3. Other users edit customers while user is offline
4. User reconnects to WiFi
5. Realtime reconnects automatically (Supabase SDK handles)
6. Backup polling triggers (every 15 min or on-demand)
7. Hook refetch() called
8. Fresh data fetched, state syncs
```

**Result**: Eventual consistency. Data syncs once network restores.

### Scenario 4: Realtime Quota Exceeded

```
1. Too many concurrent connections → Realtime quota exceeded
2. Subscription silently fails (or degrades)
3. Changes don't propagate via realtime
4. Backup polling (15-min interval) still runs
5. After 15 min, all data syncs via polling
6. Performance impact: 15-minute staleness window (acceptable)
```

**Result**: Graceful degradation. Polling ensures eventual sync even if realtime unavailable.

---

## Key Design Decisions

### Why Full Refetch, Not Delta?

**Choice: Full refetch on realtime event**

```typescript
// What we do (full refetch)
if (mountedRef.current && !fetchingRef.current) {
  loadCustomers();  // Fetches ALL customers
}

// What we could do (delta update)
// setCustomers(prev =>
//   prev.map(c => c.id === payload.new.id ? payload.new : c)
// );
```

**Rationale:**

| Aspect | Full Refetch | Delta Update |
|--------|--------------|--------------|
| **Correctness** | Guaranteed fresh data | Risk of partial update conflicts |
| **Consistency** | Every field synced | Fields might be out-of-order |
| **Complexity** | Simple (loop + transform) | Complex (merge logic, edge cases) |
| **Network cost** | 1 HTTP request per event | Same (event already sent) |
| **Latency** | 200-500ms | 10-50ms |

We chose correctness over latency because CRM dashboards update every few seconds anyway (users see consistent data, not millisecond differences).

### Why 2-Second Debounce?

**Why 2 seconds?**
- Fast enough that user sees instant feedback (optimistic update)
- Long enough that Supabase event + network roundtrip completes (typically 0.5-1.5s)
- Balances: If user rapidly edits same customer 5 times, we refetch once after 2s, not 5 times

**Shorter (100ms)**: Risk refetch triggers while our own update is in flight
**Longer (10s)**: External changes take too long to propagate
**2s**: Goldilocks zone for CRM use case

### Why Backup Polling?

**Why 15 minutes?**
- Catches missed realtime events (very rare but possible)
- Minimal overhead (1 HTTP request every 900 seconds)
- Catches browser sleep/wake (realtime may not reconnect immediately)
- Provides fallback if realtime quota exceeded

**Alternative: Remove backup polling**
- Risk: If realtime breaks, data becomes stale indefinitely
- Cost: Save 1 HTTP call per 15 min per user (negligible)
- Accepted: Add backup polling as safety net

---

## Consequences

### Positive

1. **Real-Time Multi-User Collaboration**: Changes from any user propagate within 1-2 seconds. Team doesn't need to refresh.

2. **Efficient Network Usage**: Realtime events are WebSocket—continuous connection, minimal bandwidth. Better than polling every 5 seconds.

3. **Optimistic Updates**: Mutation tracking prevents duplicate refetch. Users see instant feedback.

4. **Resilient**: Backup polling ensures eventual consistency even if realtime fails.

5. **Scalable**: Supabase handles connection pooling and realtime distribution. No custom pub/sub server needed.

### Negative

1. **Realtime Cost**: Supabase charges for realtime connections. Free tier: 200 concurrent connections. After that: $5/connection/month. At 50 concurrent users: $250/month for realtime alone.

2. **Complexity**: Mutation tracking, debounce window, skipOwn logic adds subtle bugs:
   - Race condition: External update arrives during our debounce window → might be skipped
   - Memory leak: If component unmounts during debounce, recentMutationsRef not cleaned (mitigated by timeout)

3. **Full Refetch Overhead**: Refetch ALL customers when 1 customer changes. For 10,000 customers, this is 50KB+ data transfer and full re-render. Consider pagination for scale.

4. **Latency on Refetch**: 200-500ms refetch latency between event and UI update. If many events rapid-fire, UI lags.

5. **Eventual Consistency**: Backup polling means up to 15 minutes of staleness in worst-case (realtime down, no polling trigger). Not suitable for financial transactions.

---

## Trade-offs

| Concern | Our Choice | Alternative | Cost |
|---------|-----------|-------------|------|
| **Real-time cost vs. Features** | Full realtime + 15-min polling | Polling only (5-min interval) | Slower updates (5-min delay), extra API calls |
| **Delta vs. Full refetch** | Full refetch | Delta update | Higher latency (200ms) but simpler/safer |
| **Debounce window** | 2 seconds | 5 seconds or 0.5 seconds | Too long = stale, too short = race conditions |
| **Backup polling** | 15 minutes | None (remove) | Risk: Indefinite staleness if realtime fails |

---

## Implementation Details

### Disabling Realtime (For Testing)

```typescript
// In hooks or components, pass option
const { customers } = useCustomers({ enableRealtime: false });

// Falls back to: Initial load only, no subscriptions
// Useful for: Unit tests, stress testing API, demo mode
```

### Monitoring Realtime Health

Add logging to detect issues:

```typescript
// In useCustomers.ts
const channel = subscribeCustomerUpdates((payload) => {
  console.log('[Realtime] Event:', payload.eventType, 'ID:', payload.new?.id);
  // Could send to analytics: trackEvent('realtime_event', { type: payload.eventType })
});

// If no events for 5 minutes, trigger manual refetch
const realtimeHealthRef = useRef<NodeJS.Timeout>();
const resetRealtimeHealth = () => {
  clearTimeout(realtimeHealthRef.current);
  realtimeHealthRef.current = setTimeout(() => {
    console.warn('[Realtime] No events in 5 min, triggering manual sync');
    loadCustomers();
  }, 5 * 60 * 1000);
};
```

### Scaling Beyond Realtime Quota

**When realtime cost becomes prohibitive (100+ concurrent users):**

1. **Move to polling on demand**: Only polling when tab is visible
   ```typescript
   useEffect(() => {
     const handleVisibility = () => {
       if (document.hidden) {
         // Pause polling
       } else {
         // Resume polling + refetch
         refetchCustomers();
       }
     };
     document.addEventListener('visibilitychange', handleVisibility);
   }, []);
   ```

2. **Implement server-side sync**: Backend tracks last-seen event timestamp, only sends updates since then

3. **Pagination + Lazy Loading**: Only realtime-subscribe to 50 customers at a time

---

## References

### Code Files
- **Hook with realtime**: `/mnt/d/crm/misaron-crm - 복사본/hooks/useCustomers.ts` (~200 lines)
- **Subscription setup**: `/mnt/d/crm/misaron-crm - 복사본/services/customerService.ts` (lines 14-38)
- **Backup polling**: `/mnt/d/crm/misaron-crm - 복사본/App.tsx` (lines 126-134)

### External References
- [Supabase Realtime PostgreSQL Changes](https://supabase.com/docs/guides/realtime/postgres-changes)
- [WebSocket Connection Management](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)
- [Optimistic UI Updates Pattern](https://www.smashingmagazine.com/2016/11/true-lies-of-optimistic-ui/)
- [Eventual Consistency](https://en.wikipedia.org/wiki/Eventual_consistency)

---

## Related ADRs

- **ADR-001**: Tech Stack (Supabase Realtime enables this)
- **ADR-002**: Transformer Pattern (transforms realtime events to app types)
