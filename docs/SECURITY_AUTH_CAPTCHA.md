# Little Help — Security, Authentication & CAPTCHA Report

> Scope note: This report covers static analysis and client-side code changes in the GitHub checkout. **No platform can be guaranteed completely vulnerability-free.** Production Supabase RLS policies, storage rules, auth settings, and live Turnstile keys could not be inspected directly and must be verified by the owner (see `docs/DATABASE_AND_OWNER_ACTIONS.md`).

## 1. Root Cause: `captcha protection: request disallowed (no captcha_token found)`

### Finding
PR #1 (`bf08ea7`) added Cloudflare Turnstile (`TurnstileCaptcha`) **only** to `app/forgot-password/page.tsx`. However:
- `app/login/page.tsx` called `supabase.auth.signInWithPassword({ email, password })` **without** `options.captchaToken`.
- `app/register/page.tsx` called `supabase.auth.signUp({ email, password, options: ... })` **without** `options.captchaToken`.

When Supabase Auth CAPTCHA protection is enabled in production, any login or registration attempt fails with:
`captcha protection: request disallowed (no captcha_token found)`.

### Fix Applied
- Added `TurnstileCaptcha` to both `app/login/page.tsx` and `app/register/page.tsx`.
- Passed `captchaToken` in `options` for `signInWithPassword` and `signUp` (matching `forgot-password`).
- Blocked form submission with a clear user-facing message whenever the token is absent, expired, or failed.
- Reset the Turnstile widget (`captchaWidgetKey` increment) and cleared `captchaTokenRef` in `finally` after every submission attempt so single-use tokens are never replayed.
- Added expiry, load-error, and unsupported-browser inline messaging in `app/components/TurnstileCaptcha.tsx`.
- **Never bypassed CAPTCHA**: if `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is unset, the widget shows a configuration alert and does not generate a fake token.
- Enforced automated regression check in `scripts/static-audit.mjs` so future commits cannot call `signInWithPassword`, `signUp`, or `resetPasswordForEmail` without `captchaToken`.

### Remaining Owner Verification
Confirm in Supabase Dashboard → Authentication → Bot and Abuse Protection and Cloudflare Turnstile Dashboard that:
1. Production Turnstile site key matches `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in the deployment environment.
2. Turnstile secret key in Supabase matches the same Cloudflare widget.
3. All production and preview hostnames are listed in Cloudflare Turnstile allowed hostnames.
4. Test login, registration, forgot password, and reset password end-to-end on the deployed site.

## 2. Authentication Hardening Summary

| Flow | Changes Applied |
| --- | --- |
| `/login` | Turnstile CAPTCHA, `useHydrated()`, `isValidEmail()`, `normalizeEmail()`, double-submit ref guard, `friendlyAuthError()`, widget reset, ARIA/autoComplete attributes |
| `/register` | Turnstile CAPTCHA, `validateRegistration()` (full password complexity, phone format, name/country/role bounds, terms checkbox), `buildAuthRedirect()`, `friendlyAuthError()`, anti-enumeration confirmation text, password cleared on success, widget reset |
| `/forgot-password` | Preserved Turnstile flow; benefits from upgraded `TurnstileCaptcha` and `friendlyAuthError()` |
| `/reset-password` | Verifies active recovery session (`onAuthStateChange` + `getUser()`), handles expired/invalid links gracefully, enforces full `validatePassword()` policy (was previously 6 chars!), double-submit guard, clears redirect timer on unmount, `friendlyAuthError()` |

## 3. Application Security Fixes

1. **PostgREST `.or()` Filter Injection Prevention (`app/chat/page.tsx`)**
   - Previously interpolated raw URL query parameter `receiverId` directly into `.or("and(sender_id.eq...,receiver_id.eq.${receiverId})...")`.
   - Now validates `requestId` and `receiverId` with strict RFC-style UUID regex (`isValidUuid`) before querying and rejects self-chat (`receiverId === user.id`).
   - Also validates UUIDs in `my-chats`, `my-requests`, `helper`, `notifications`, and `admin` actions, and URL-encodes all query params with `encodeURIComponent`.
2. **Error Information Disclosure Prevention (`lib/auth-errors.ts`, `lib/data-errors.ts`)**
   - Removed raw `error.message` rendering across all 12+ pages so Postgres table names, column names, RLS policy names, and internal auth details are not leaked to end users.
   - `friendlyAuthError` now handles `Error` instances and plain Supabase `{ message, code }` objects, including CAPTCHA failures, rate limits, weak/same password, expired OTP/session, signup disabled, network errors, and missing configuration.
3. **False-Success Prevention on RLS-Blocked/Stale Writes**
   - `app/admin/page.tsx` `updateStatus`: chains `.eq("status", "pending").select("id, status").maybeSingle()` so 0-row updates (RLS block or concurrent review) report an error instead of claiming `"Request successfully approved"`.
   - `app/notifications/page.tsx` `markAsRead`: chains `.eq("user_id", userId).select("id").maybeSingle()`.
   - `app/chat/page.tsx`: scopes read-receipt updates with `.eq("receiver_id", user.id)`.
4. **HTTP Security Headers & CSP (`lib/security-headers.ts`, `next.config.ts`)**
   - Disabled `X-Powered-By` (`poweredByHeader: false`).
   - Added `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, `X-DNS-Prefetch-Control: off`, and `Strict-Transport-Security`.
   - CSP allows `https://challenges.cloudflare.com`, `https://*.supabase.co`, `wss://*.supabase.co`, plus the configured `NEXT_PUBLIC_SUPABASE_URL` origin; blocks `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`.
   - **Known CSP trade-off**: Because this app uses Next.js `cacheComponents: true` with static shell prerendering, `script-src` and `style-src` currently allow `'unsafe-inline'` (no `'unsafe-eval'` in production). Migrating to a dynamic nonce-based CSP in `proxy.ts` is recommended as a follow-up if all routes can be dynamically rendered.
5. **Admin Route Hardening**
   - Both `/admin` and `/admin/interests` now check `profile?.is_admin === true` strictly and render a dedicated Access Denied view when unauthorized (previously `/admin/interests` still rendered admin headers and summary card).
   - **Reminder**: Client-side checks are UX-only. Server-side Supabase RLS must enforce `is_admin` on all privileged reads/writes.
6. **Input Validation & Bounds (`lib/validation.ts`)**
   - Added `isValidUuid`, `isValidPhone`, email length limit (254), password max length (128).
   - Wired `validateHelpRequest` into `/need-help`, `validateRegistration` into `/register`, `validatePassword` into `/reset-password`, and `validateChatMessage` into `/chat`.
7. **Dependency Security Audit**
   - Production dependencies (`npm audit --omit=dev`): **0 vulnerabilities**.
   - Dev dependencies (`npm audit`): **8 vulnerabilities** (1 critical `cross-spawn` Windows command/argument injection advisory in `>=7.0.0 <7.1.0`; 7 moderate `minimatch` → `@typescript-eslint/*` advisories). `npm audit fix --dry-run` could not run inside this restricted offline VM environment due to `EALLOWREMOTE` on `@tailwindcss/oxide-wasm32-wasi`; owner should run `npm audit fix` locally and verify CI passes.
8. **Static Security Checks (`scripts/static-audit.mjs`)**
   - Checks XSS/exec sinks (`dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`), secret/service-role patterns, non-public `process.env` access in `"use client"` files, CAPTCHA token coverage, internal raw `<a>` tags, PostgREST filter validation, and migration ordering.

## 4. OWASP Coverage Status (Client Checkout Scope)

- **XSS**: React auto-escaping verified; static audit found 0 dangerous DOM sinks. CSP added.
- **CSRF**: Supabase JWT bearer auth in browser SDK; no cookie-mutating custom API endpoints in this checkout.
- **SQL / Filter Injection**: Parameterized PostgREST queries; UUID validation enforced before `.or()` interpolation in `/chat`.
- **IDOR / Broken Access Control**: Client checks fixed; **server-side RLS enforcement unverified** (`NEEDS OWNER ACTION`).
- **Rate Limiting / Abuse**: Turnstile enforced on all credential/reset flows; **distributed API/edge rate limiting depends on Supabase/Cloudflare/Vercel config** (`NEEDS OWNER ACTION`).
- **Session & Cookie Security**: `persistSession`, `autoRefreshToken`, `detectSessionInUrl` configured explicitly; browser SDK stores sessions in `localStorage` by default (consider migrating to `@supabase/ssr` HttpOnly cookies in a future architecture pass for stronger XSS session resistance).
- **File Upload / Storage Security**: No file uploads or Supabase Storage calls exist in this checkout.
- **Secrets Exposure**: Zero secrets, private keys, or `service_role` references in source code.
