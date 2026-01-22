# Implementation Plan: Simple Landing Page with URL Parameters

## Summary

Add a phone-only landing page that supports different intake sources via URL parameters. The landing page will be ultra-simple (just phone number + submit button) and allow team-based source tracking through query parameters.

## Requirements Recap

1. **Ultra-simple form**: Phone number field + register button only
2. **URL-based customization**: `/#/landing?source=team1&title=...&desc=...`
3. **Team-based sources**: team1, team2, etc. (not facebook/google)
4. **Duplicate detection**: Keep existing flow - register anyway, show notice on completion
5. **Success page**: Keep current completion screen with duplicate messaging
6. **Internal tool**: Staff creates URLs, not for customer use

## Architecture Decision: Minimal Single-File Modification

**Chosen Approach**: Modify only `components/LandingPage.tsx` to read URL parameters and simplify the form to phone-only.

**Why this approach**:
- **Simplest**: Only 1 file needs changes (vs 5-6 files in other approaches)
- **Sufficient**: Meets all requirements without over-engineering
- **Maintainable**: "Basic text that we'll change later" doesn't need complex architecture
- **Quick**: Can implement in <30 minutes

## Critical Files

### Files to Modify

1. **`/mnt/c/Users/MSI/Downloads/loanpro-crm/components/LandingPage.tsx`** (Primary change)
   - Add `useSearchParams` import for URL parameter reading
   - Remove `name` and `amount` state variables
   - Add URL param reading: `source`, `title`, `desc`
   - Update customer object to use dynamic `source` from URL
   - Use placeholder values for `name` ('고객') and `neededAmount` (0)
   - Remove name and amount input fields from form
   - Use dynamic title/description from URL params in UI

## Implementation Details

### 1. URL Parameter Schema

```
/#/landing?source=team1&title=빠른대출상담&desc=연락처만남겨주세요
```

| Parameter | Required | Default | Description |
|-----------|----------|---------|-------------|
| `source` | No | `'랜딩페이지_직접'` | Intake source (saved to Customer.source) |
| `title` | No | `'빠른 대출 상담'` | Page headline |
| `desc` | No | `'정보를 입력하시면 5분 내로 연락드립니다.'` | Page description |

### 2. Example URLs

**Default (no parameters)**:
```
http://localhost:3000/#/landing
```
- Title: "빠른 대출 상담"
- Desc: "정보를 입력하시면 5분 내로 연락드립니다."
- Source: "랜딩페이지_직접"

**Team 1 Landing**:
```
http://localhost:3000/#/landing?source=1팀_김과장&title=1팀 긴급상담&desc=30분내연락
```
- Title: "1팀 긴급상담"
- Desc: "30분내연락"
- Source: "1팀_김과장"

**Team 2 with Korean text**:
```
http://localhost:3000/#/landing?source=2팀_박대리&title=빠른%20대출&desc=즉시%20상담
```
- Browser auto-encodes Korean characters
- Title: "빠른 대출"
- Desc: "즉시 상담"
- Source: "2팀_박대리"

### 3. Code Changes in LandingPage.tsx

**A. Import Changes (Line 1-3)**

Add `useSearchParams` import:
```typescript
import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom'; // ADD THIS
import { Customer, CustomerCategory, CustomerStatus } from '../types';
import { Loader2, AlertCircle } from 'lucide-react';
```

**B. State Management (Lines 9-16)**

Replace state variables with URL param reading:
```typescript
// REMOVE these lines:
// const [name, setName] = useState('');
// const [amount, setAmount] = useState('');

// KEEP:
const [phone, setPhone] = useState('');
const [submitted, setSubmitted] = useState(false);
const [isDuplicate, setIsDuplicate] = useState(false);
const [loading, setLoading] = useState(false);
const [error, setError] = useState<string | null>(null);

// ADD: Read URL parameters
const [searchParams] = useSearchParams();
const source = searchParams.get('source') || '랜딩페이지_직접';
const title = searchParams.get('title') || '빠른 대출 상담';
const description = searchParams.get('desc') || '정보를 입력하시면 5분 내로 연락드립니다.';
```

**C. Customer Object Construction (Lines 23-48)**

Update to use dynamic source and placeholder values:
```typescript
const newCustomer: Customer = {
  id: `ext-${Date.now()}`,
  source: source, // ← Dynamic from URL
  category: CustomerCategory.New,
  status: CustomerStatus.Potential,
  name: '고객', // ← Placeholder (staff will update)
  phone,
  neededAmount: 0, // ← Placeholder (staff will update)
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  history: [],
  memos: [],
  birthDate: '',
  address: '',
  existingLoanAmount: 0,
  creditScore: 0,
  jobTitle: '',
  salary: 0,
  employmentTenure: '',
  loanPurpose: '',
  hasOverdue: false,
  hasLicense: false,
  hasInsurance: false,
  hasCreditCard: false,
  isDuplicate: false,
};
```

**D. UI Changes (Lines 96-144)**

Replace hardcoded title/description and remove name/amount fields:
```typescript
// Header - use dynamic values
<div className="text-center mb-8">
  <h1 className="text-3xl font-extrabold text-slate-900 mb-2">{title}</h1>
  <p className="text-slate-500">{description}</p>
</div>

// Form - phone only
<form onSubmit={handleSubmit} className="space-y-4">
  <div>
    <label className="block text-sm font-medium text-gray-700 mb-1">연락처</label>
    <input
      required
      type="tel"
      value={phone}
      onChange={(e) => setPhone(e.target.value)}
      className="w-full border-gray-300 rounded-md shadow-sm p-3 border focus:ring-blue-500 focus:border-blue-500"
      placeholder="010-0000-0000"
      disabled={loading}
    />
  </div>

  <button
    type="submit"
    disabled={loading}
    className="w-full bg-blue-600 text-white font-bold py-3 rounded-md hover:bg-blue-700 transition-colors shadow-lg mt-4 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
  >
    {loading ? (
      <>
        <Loader2 className="w-5 h-5 animate-spin" />
        접수 중...
      </>
    ) : (
      '무료 상담 신청하기'
    )}
  </button>
</form>
```

### 4. Data Flow (Unchanged)

The submission flow remains exactly the same:

```
User fills phone → Submit
  → handleSubmit() creates Customer with dynamic source
    → onSubmit(customer) [prop from App.tsx]
      → LandingPageWrapper in App.tsx
        → useCustomers().addCustomer()
          → customerService.addCustomer()
            → findCustomerByPhone() [duplicate detection]
              → Insert to Supabase with source field
              → Add history log "접수"
            → Return { customer, isDuplicate: boolean }
          → Update local state
        → Return isDuplicate to LandingPage
      → Show success screen (duplicate or new)
```

### 5. What Stays the Same

- **Success/duplicate screens**: No changes (lines 61-90)
- **Error handling**: No changes (lines 54-58, 101-106)
- **Loading states**: No changes
- **Duplicate detection**: Still works via phone matching
- **App.tsx wrapper**: No changes needed
- **Routing**: Still uses `/#/landing` route
- **Props interface**: No changes (still receives `onSubmit` callback)

## Testing & Verification

### Manual Testing Checklist

1. **Default behavior**:
   - Visit `http://localhost:3000/#/landing`
   - Should show "빠른 대출 상담" title
   - Phone field only
   - Submit should work and save source as "랜딩페이지_직접"

2. **Custom source**:
   - Visit `/#/landing?source=team1`
   - Submit phone number
   - Check in customer list that source = "team1"

3. **Custom title and description**:
   - Visit `/#/landing?source=team2&title=테스트제목&desc=테스트설명`
   - Should display "테스트제목" and "테스트설명"

4. **Duplicate detection**:
   - Submit same phone number twice
   - Second submission should show "접수 완료 (중복)" message
   - Both entries should appear in customer list

5. **Error handling**:
   - Submit empty form (browser validation should block)
   - Test network error scenario
   - Verify error message displays

6. **Korean URL encoding**:
   - Visit `/#/landing?title=한글제목`
   - Browser should auto-encode/decode properly

### Database Verification

After submitting through the landing page, verify in Supabase or customer list:

```
Customer record should have:
- source: (value from URL param)
- category: "신규고객"
- status: "가망고객"
- phone: (entered value)
- name: "고객" (placeholder)
- neededAmount: 0 (placeholder)
- isDuplicate: true/false (based on phone matching)
- history: [{action: "접수", detail: "시스템을 통해 접수됨", agentName: "System"}]
```

### Edge Cases to Test

- **Missing parameters**: URL with no params should use defaults
- **Empty parameter values**: `?source=` should use default
- **Special characters**: Test `?source=1팀_김과장-프로모션`
- **Long values**: Test very long title/description strings
- **XSS attempt**: React should auto-escape any HTML in params

## Build Sequence

1. ✅ **Phase 1**: Modify LandingPage.tsx
   - Add useSearchParams import
   - Update state management
   - Update customer object construction
   - Update UI to use dynamic values
   - Remove name and amount fields

2. ✅ **Phase 2**: Test default behavior
   - No URL params should work as before
   - Phone-only form should submit successfully

3. ✅ **Phase 3**: Test URL parameters
   - Test source parameter
   - Test title parameter
   - Test description parameter
   - Test all three together

4. ✅ **Phase 4**: Test duplicate detection
   - Submit same phone twice
   - Verify duplicate message shows
   - Verify both records in database

5. ✅ **Phase 5**: Verify customer list
   - Check source field displays correctly
   - Check name shows as "고객"
   - Check amount shows as "0원"
   - Verify staff can edit these fields later

## Notes & Considerations

### Why Placeholder Values?

The `name` and `neededAmount` fields in the Customer model are required but not collected in the phone-only form. We use placeholders:
- `name: '고객'` - Generic "customer" label, staff will update during consultation
- `neededAmount: 0` - Will be determined during consultation

This is acceptable for an internal intake tool where staff will complete the record later.

### URL Parameter Best Practices

**For Staff Creating URLs**:
- Keep sources consistent: `team1`, `team2`, `1팀_김과장`, etc.
- Use descriptive sources for tracking: `네이버광고_2024Q1` better than `ad1`
- Korean text is fine - browser handles encoding automatically
- Test URLs before sharing with team

**URL Length**:
- Query parameters can be long - no practical limit for this use case
- If URLs get unwieldy, can use URL shortener services

### Future Enhancements (Not in This Implementation)

- **Admin URL builder**: UI tool to generate landing page URLs
- **Source enum**: Standardize source values in code
- **Analytics**: Track conversion rates per source
- **A/B testing**: Multiple URLs per source to test messaging
- **Additional fields**: Easy to add back name/amount via URL param

### Migration Strategy

**No Migration Needed**:
- Existing `/#/landing` route still works (uses defaults)
- No breaking changes to Customer model
- No changes to duplicate detection logic
- Backward compatible with current usage

**New URLs for Teams**:
1. Create URLs with source parameters for each team/member
2. Share URLs with team members
3. Track intake by filtering customer list by source field
4. Staff can see which team/member generated each lead

## Success Criteria

✅ Phone-only landing page works with just phone number field
✅ URL parameters (source, title, desc) customize the page
✅ Default values used when parameters not provided
✅ Duplicate detection still works via phone matching
✅ Success/duplicate screens show appropriate messages
✅ Customer records saved with correct source value
✅ Existing App.tsx routing and wrapper unchanged
✅ No breaking changes to current landing page behavior

## Implementation Time Estimate

- Code changes: 15-20 minutes
- Testing: 15-20 minutes
- Total: ~30-40 minutes

This is a simple, focused change that meets all requirements without over-engineering.
