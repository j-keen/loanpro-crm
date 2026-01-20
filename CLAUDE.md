# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

LoanPro CRM is a Korean-language loan customer relationship management system built with React. It features real-time dashboards, customer tracking with duplicate detection, team management, and a public intake form.

## Commands

```bash
npm install      # Install dependencies
npm run dev      # Start dev server at http://localhost:3000
npm run build    # Production build to /dist
npm run preview  # Preview production build
```

## Architecture

### State Management
Global state lives in `App.tsx` and is passed down via props. No external state library is used. Key state:
- `customers: Customer[]` - All customer records
- `teams: Team[]` - Team structure with members
- `isAdmin: boolean` - Controls admin UI visibility

### Routing
Uses `HashRouter` from react-router-dom (not BrowserRouter). Routes:
- `/` - Dashboard with analytics
- `/customers` - Customer list with filtering/pagination
- `/team` - Team member management
- `/admin` - Admin tools (requires admin mode)
- `/landing` - Public customer intake form (separate layout, no nav)

### Data Models (types.ts)
- `Customer` - Core entity with Korean enum values for `category` (신규고객, 기존고객, etc.) and `status` (가망고객, 진행중, etc.)
- `Team` / `TeamMember` - Team structure with roles (Admin/Manager/Staff)
- `HistoryLog` / `Memo` - Customer activity tracking

### Component Structure
```
components/
├── Dashboard.tsx      # KPIs, bar/pie charts with date filtering
├── CustomerList.tsx   # Table with search, multi-filter, pagination, column toggle
├── CustomerDetail.tsx # Slide-over form editor with memo/history sidebar
├── LandingPage.tsx    # Public intake form (separate from main layout)
├── TeamManagement.tsx # Team assignment UI
└── AdminTools.tsx     # CSV export, admin utilities
```

### Key Implementation Details
- **Duplicate detection**: Phone number matching in `addCustomer()` (App.tsx:21-28)
- **Mock data**: 60 customers generated in `constants.ts` with ~15% duplicate rate
- **Styling**: Tailwind CSS via CDN in index.html (not PostCSS build)
- **Date filtering**: 'today', 'week', 'month', 'prevMonth', 'all', 'custom' types

## Environment Variables

Set `GEMINI_API_KEY` in `.env.local` for Gemini API integration (currently placeholder).

## Notes

- All UI text is in Korean
- No testing framework configured
- No backend - uses mock data; designed for future Supabase integration
