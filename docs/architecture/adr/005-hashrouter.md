# ADR-005: HashRouter for Client-Side Routing

**Status:** Accepted

**Date:** 2025-01-26

**Authors:** LoanPro CRM Development Team

---

## Context

LoanPro CRM is deployed as a Single Page Application (SPA) on Vercel (static hosting). The application has multiple routes:
- `/` - Dashboard
- `/customers` - Customer List
- `/landing-mgmt` - Landing Template Management
- `/team` - Team Member Management
- `/admin` - Admin Tools
- `/landing` - Public intake form (no auth required)

The team needed to choose between client-side routing strategies. Static hosting platforms don't execute custom server logic, requiring careful routing decisions.

---

## Decision

**Use `react-router-dom` HashRouter instead of BrowserRouter**

### Implementation

**Location**: `/mnt/d/crm/misaron-crm - 복사본/App.tsx` (line 2, 26)

```typescript
import { HashRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';

const App: React.FC = () => {
  return (
    <AuthProvider>
      <Router>  {/* HashRouter with alias "Router" */}
        <AppContent />
      </Router>
    </AuthProvider>
  );
};

// Routes defined in AppLayout component
<Routes>
  <Route path="/" element={<Dashboard ... />} />
  <Route path="/customers" element={<CustomerList ... />} />
  <Route path="/landing-mgmt" element={<LandingManagement ... />} />
  <Route path="/team" element={<TeamManagement ... />} />
  <Route path="/admin" element={<AdminTools ... />} />
  <Route path="*" element={<Navigate to="/" />} />
</Routes>
```

### URL Format

**HashRouter** uses URL fragments (hash portion):

| Route | HashRouter URL | BrowserRouter URL |
|-------|----------------|-------------------|
| Dashboard | `https://app.com/#/` | `https://app.com/` |
| Customers | `https://app.com/#/customers` | `https://app.com/customers` |
| Team | `https://app.com/#/team` | `https://app.com/team` |
| Public Landing | `https://app.com/#/landing` | `https://app.com/landing` |

### Public Landing Route

Special handling for unauthenticated `/landing` page:

```typescript
// App.tsx, lines 33-40
const AppContent: React.FC = () => {
  const { user, profile, loading: authLoading, signIn, signOut } = useAuthContext();
  const location = useLocation();
  const isLandingPage = location.pathname === '/landing';

  // Landing page is public - doesn't need auth
  if (isLandingPage) {
    return <LandingPageWrapper />;
  }

  // Show loading while checking auth
  if (authLoading) {
    return <LoadingSpinner fullScreen message="인증 확인 중..." />;
  }

  // Not logged in - show login page
  if (!user) {
    return <Login onLogin={signIn} />;
  }

  // Logged in - show main app
  return <AuthenticatedApp userEmail={user.email || ''} onSignOut={signOut} profile={profile} />;
};
```

---

## Why HashRouter

### No Server-Side Routing Configuration Needed

**BrowserRouter requires server-side routing:**

With BrowserRouter, when user navigates to `https://app.com/customers`, the browser requests `/customers` from the server. The server must:
1. Recognize this is a front-end route (not a backend API)
2. Return `index.html` (the SPA entry point)
3. Let React Router take over client-side

**Vercel Static Hosting limitation**: If you deploy an SPA to Vercel without configuring routing, requesting `/customers` returns 404 (file not found).

**Fix for BrowserRouter**: Add `vercel.json` configuration:
```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

This tells Vercel to rewrite all routes to `/index.html`, but adds complexity and requires understanding deployment config.

**HashRouter simplifies this**: Since `/landing` in URL becomes `/#/landing` (hash portion), the browser only requests `/` from server, then React Router handles routing client-side. No server config needed.

### Single HTML File Deployment

HashRouter works perfectly with "Deploy a single HTML file" model:
1. Build SPA to `/dist/index.html`
2. Deploy to Vercel (or any static host)
3. All routes work automatically
4. No server routing rules needed

---

## Consequences

### Positive

1. **Zero Server Configuration**: Deploy to static host, routes work. No Vercel config, no nginx rewrite rules, no Apache `.htaccess`.

2. **Works Everywhere**: Supports GitHub Pages, Netlify, AWS S3 + CloudFront, any static host without special setup.

3. **Simpler Deployment**: Vercel preview URLs work instantly. No need to troubleshoot routing failures.

4. **Self-Contained**: URL format is entirely client-side. Public/private landing pages both served from same `index.html`.

5. **No Server Dependencies**: Can literally serve with `python -m http.server 8000` locally (all routes work).

### Negative

1. **Ugly URLs**: Hash fragments (`#/customers`) are less clean than clean paths (`/customers`). May confuse users.

2. **No SEO (for public landing)**: Search engines may not crawl hash-based routes as effectively as clean URLs. The public `/landing` form won't rank well in search.

3. **Browser Back Button Subtlety**: Hash changes don't trigger full page reload, but `location.hash` history works oddly in some older browsers (mitigated by React Router's history management).

4. **Sharing Links**: Sharing `https://app.com/#/customers/123` might break if shared externally (recipient may not have auth). With BrowserRouter, can construct shareable links more cleanly (though still requires auth).

5. **API Routes Harder**: If later adding server-side API routes (e.g., `/api/customers`), distinguishing from SPA routes becomes confusing. With BrowserRouter, `/api/*` clearly separate from `/` routes.

---

## Trade-offs

| Concern | HashRouter | BrowserRouter |
|---------|------------|---------------|
| **Server config needed?** | No | Yes (must rewrite to /index.html) |
| **URL aesthetics** | Ugly (#/customers) | Clean (/customers) |
| **SEO for public pages** | Poor (hash routes not crawled well) | Good (clean URLs crawled) |
| **Deployment friction** | Minimal (works anywhere) | Some (need routing config) |
| **Static hosting** | Perfect fit | Requires config |
| **Server-side rendering** | Not possible | Possible (but not planned) |
| **API + UI in same domain** | Harder to distinguish | Natural separation (/api/* vs /) |

---

## Why Not BrowserRouter?

BrowserRouter is superior for SEO and clean URLs, but requires:

1. **Deployment Configuration**:
   ```json
   {
     "rewrites": [
       { "source": "/(.*)", "destination": "/index.html" }
     ]
   }
   ```

2. **Server Capabilities**: Vercel or any host must support rewrite rules (not all do).

3. **Maintenance**: Another config to update if hosting changes.

4. **Testing Complexity**: Local dev and deployment routing might differ.

**Cost-benefit**: For an internal CRM tool (not public-facing), the uglier URLs are acceptable trade-off for zero deployment friction. If team later needs SEO (building marketing pages), can migrate to BrowserRouter + proper routing config.

---

## Public Landing Page Design

The public intake form (`/landing`) is accessible without authentication:

```typescript
// User journey:
// 1. Click link to public landing: https://app.com/#/landing
// 2. Browser navigates to hash
// 3. React Router renders <LandingPage />
// 4. No auth check (bypassed before auth check in AppContent)
// 5. User fills form, submits
// 6. Form calls addCustomer() hook (Supabase RLS allows anonymous inserts)
// 7. Duplicate detected → show modal
// 8. Success → show success modal
```

**Supabase RLS allows this** via anonymous (unauthenticated) policy:

```sql
CREATE POLICY "Allow anonymous customer inserts"
  ON customers
  FOR INSERT
  WITH CHECK (auth.uid() IS NULL);  -- No user ID = anonymous
```

So the public landing page:
- Needs NO server configuration
- Needs NO special auth handling
- Just submits to Supabase directly
- Works on any static host (no server needed)

---

## Future Migration Path

If SEO becomes critical later (e.g., marketing team wants public landing to rank in Google), migration to BrowserRouter:

1. **Add routing config to deployment** (Vercel, Netlify, etc.)
2. **Update App.tsx**: Replace `HashRouter` with `BrowserRouter`
3. **Update links**: Remove `#` from URLs (React Router does this automatically)
4. **Update sharing**: Public landing URL becomes `https://app.com/landing` (cleaner)

**Effort**: ~30 minutes. HashRouter choice doesn't lock you in.

---

## Implementation Details

### Local Development

No special setup needed:

```bash
npm run dev  # Starts Vite dev server
# Navigate to http://localhost:5173/#/customers
# All routes work immediately
```

### Production Build

Standard SPA build (same for both routing strategies):

```bash
npm run build    # Outputs /dist/index.html + JS bundles
npm run preview  # Preview production build locally
```

### Deep Linking

HashRouter supports deep links (navigate directly to any route):

```
https://app.com/#/customers/abc-123/edit
```

Browser:
1. Loads `/index.html`
2. React Router parses `#/customers/abc-123/edit`
3. Renders appropriate component
4. API loads customer data asynchronously

---

## References

### Code Files
- **Router setup**: `/mnt/d/crm/misaron-crm - 복사본/App.tsx` (lines 1-40, 387-433)
- **Landing page**: `/mnt/d/crm/misaron-crm - 복사본/components/LandingPage.tsx`
- **Route definitions**: `/mnt/d/crm/misaron-crm - 복사본/App.tsx` (AppLayout component)

### External References
- [React Router HashRouter Documentation](https://reactrouter.com/en/main/router-components/hash-router)
- [React Router BrowserRouter Documentation](https://reactrouter.com/en/main/router-components/browser-router)
- [Vercel Rewrites Configuration](https://vercel.com/docs/project-configuration#project-configuration/rewrites)
- [SPA Deployment Strategies](https://create-react-app.dev/deployment/static-server/)
- [SEO for Single Page Applications](https://developers.google.com/search/docs/beginner/javascript-seo-basics)

---

## Related ADRs

- **ADR-001**: Tech Stack (React + Vite + Supabase enables this choice)
