# Little Help — Project Audit & Architecture

> Branch: `autonomous/production-readiness` (branched from `main` @ `fdba932662dd354bedca6d939c8dc45397d9c976`)
> Notice: The owner's local VS Code workspace may contain uncommitted work not present in this GitHub checkout. All changes in this branch are strictly additive or targeted repairs of existing files.

## 1. Tech Stack

- **Framework**: Next.js `16.4.6` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`)
- **UI**: React `19.3.0`, TypeScript `^5` (`strict: true`), Tailwind CSS `4.3.3`
- **Backend/Auth**: `@supabase/supabase-js` `^2.119.0` (browser client with Supabase Auth + PostgREST + Realtime)
- **CAPTCHA**: `@marsidev/react-turnstile` `^1.6.3` (Cloudflare Turnstile)
- **Linting**: ESLint `^9` with `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript`
- **Unit Testing**: Node.js 22 built-in `node:test` + `tsc -p tsconfig.test.json` (zero extra npm dependencies)

## 2. Complete Route Inventory (Existing in GitHub Checkout)

| Route | File | Type | Auth Requirement | Purpose |
| --- | --- | --- | --- | --- |
| `/` | `app/page.tsx` | Server Component | Public | Landing page, categories, how it works, contact footer |
| `/login` | `app/login/page.tsx` | Client Component | Public | Email/password login with Turnstile CAPTCHA |
| `/register` | `app/register/page.tsx` | Client Component | Public | Account registration with Turnstile CAPTCHA & validation |
| `/forgot-password` | `app/forgot-password/page.tsx` | Client Component | Public | Password reset request with Turnstile CAPTCHA |
| `/reset-password` | `app/reset-password/page.tsx` | Client Component | Recovery Session | Update password with recovery session check & strong password policy |
| `/dashboard` | `app/dashboard/page.tsx` | Client Component | Authenticated | Role-based redirect (`admin`, `helper`, `seeker`) or hub (`both`) |
| `/need-help` | `app/need-help/page.tsx` | Client Component | Authenticated | Submit new help request (status `pending`) |
| `/my-requests` | `app/my-requests/page.tsx` | Client Component | Authenticated | View submitted requests & interested helpers, link to chat |
| `/helper` | `app/helper/page.tsx` | Client Component | Helper / Both | Browse approved requests, submit interest, link to chat |
| `/chat` | `app/chat/page.tsx` | Client Component | Authenticated | Realtime 1:1 request-scoped messaging with read receipts |
| `/my-chats` | `app/my-chats/page.tsx` | Client Component | Authenticated | Conversation inbox grouped by `(request_id, other_user_id)` |
| `/notifications` | `app/notifications/page.tsx` | Client Component | Authenticated | Realtime notification list, mark read, open related chat |
| `/admin` | `app/admin/page.tsx` | Client Component | Admin (`is_admin`) | Approve/reject pending help requests |
| `/admin/interests` | `app/admin/interests/page.tsx` | Client Component | Admin (`is_admin`) | View helper interests including helper phone numbers |
| Error UI | `app/error.tsx` | Client Component | N/A | Next.js 16 route-level error boundary (`{ error, retry }`) |
| Global Error | `app/global-error.tsx` | Client Component | N/A | Next.js 16 root error boundary (`{ error, retry }`) |
| 404 UI | `app/not-found.tsx` | Server Component | N/A | Branded not-found page |

### API Routes
- **None present** in this GitHub checkout (`app/api/` does not exist). All data operations go directly from the browser to Supabase via the publishable key, so **Supabase RLS is the sole authoritative server-side security boundary**.

## 3. Components & Shared Libraries

| File | Role |
| --- | --- |
| `app/components/TurnstileCaptcha.tsx` | Cloudflare Turnstile widget wrapper with expiry/error/unsupported messaging |
| `app/components/NotificationBell.tsx` | Realtime unread notification badge link with accessible `aria-label` |
| `lib/supabase.ts` | Lazy-initialized Supabase browser client proxy with strict URL validation |
| `lib/validation.ts` | Email, phone, UUID, password, registration, help request, and chat message validation |
| `lib/auth-errors.ts` | Safe, user-friendly mapping of Supabase Auth & CAPTCHA errors |
| `lib/data-errors.ts` | Safe, user-friendly mapping of Postgres/PostgREST/RLS errors |
| `lib/auth-submission.ts` | Shared async auth submission wrapper |
| `lib/site.ts` | Origin & redirect URL validation (`HTTP`/`HTTPS` only) |
| `lib/security-headers.ts` | CSP and HTTP security header builder |
| `lib/use-hydrated.ts` | Hydration readiness hook using `useSyncExternalStore` |

## 4. Features Referenced in Mission Prompt Not Present in This Checkout

These were **not** invented or stubbed with placeholders to avoid fake functionality and preserve compatibility with any uncommitted local VS Code work:

- `app/api/` backend endpoints & server-side rate limiting
- `supabase/migrations/` SQL migrations & rollback files
- User profile viewing/editing page
- Help request editing/withdrawal/completion confirmation
- Seeker/Admin interest accept/reject workflow UI (only read-only status badges exist)
- Reviews & ratings
- Analytics & cookie/tracking consent
- Organisation / NGO pages
- Sponsorship / CSR pages
- Safety / reporting submission flow
- Legal pages (Terms & Conditions, Privacy Policy) — referenced as text in `/register` checkbox

## 5. Performance, Reliability & Serverless Notes

### Improvements Applied
- Parallelized independent queries in `app/helper/page.tsx` using `Promise.all`.
- Replaced `select("*")` with explicit column lists across `my-requests`, `helper`, `chat`, `my-chats`, `notifications`, `admin`, and `admin/interests`.
- Added `.limit(...)` bounds on list queries (`100`–`500`) and loaded the latest `200` chat messages chronologically (descending query + reverse).
- Added async cancellation guards (`let active = true`) and cleaned up timers and Supabase Realtime channels on unmount.
- Added double-submission ref guards on all auth forms and action buttons.
- Added `app/error.tsx`, `app/global-error.tsx`, and `app/not-found.tsx`.
- Replaced internal `<a href="/...">` tags with `<Link>` for client-side navigation.

### Known Architecture Limitations
- **Client-side rendering**: All authenticated pages are `"use client"` and query Supabase after hydration. Moving initial reads to Server Components with `@supabase/ssr` cookie sessions would improve TTFB and enable server-side route protection/redirects.
- **No distributed rate limiting in repo**: There are no API routes or middleware rate limiters in this checkout. Rate limiting currently depends entirely on Supabase Auth / Cloudflare Turnstile / edge WAF. Do **not** rely on per-instance in-memory Maps for serverless deployments.
- **No pagination UI**: List queries are bounded with `.limit()` to prevent runaway payloads; cursor-based pagination will be needed at scale.
- **Realtime reconnection/resync**: `NotificationBell` and `chat` subscribe to Postgres changes; under spotty networks, manual refresh or re-fetching on window focus/reconnect is recommended as a follow-up.
- **Chat message ordering**: Ordering by `created_at` alone can occasionally tie when two messages share the same timestamp; adding a secondary `.order("id")` tie-breaker is recommended once the schema is confirmed.
