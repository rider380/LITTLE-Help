# Little Help — Database Review & Required Owner Actions

> **STRICT SAFETY GUARANTEE**: Production Supabase was **NOT** accessed, modified, or migrated during this mission. No service-role keys or database passwords were requested or handled.

## 1. Repository Migration & Rollback Status

- `supabase/migrations/` does **not** exist in this GitHub checkout (`main` @ `fdba932662dd354bedca6d939c8dc45397d9c976`).
- No `.sql`, schema, seed, trigger, or rollback files exist in this checkout.
- Tables referenced by the frontend code:
  - `profiles` (`id`, `full_name`, `phone`, `country`, `role`, `is_admin`)
  - `help_requests` (`id`, `user_id`, `title`, `category`, `description`, `amount`, `location`, `status`, `created_at`)
  - `help_interests` (`id`, `request_id`, `helper_id`, `status`, `created_at`)
  - `chat_messages` (`id`, `request_id`, `sender_id`, `receiver_id`, `message`, `is_read`, `created_at`)
  - `notifications` (`id`, `user_id`, `request_id`, `message_id`, `title`, `body`, `is_read`, `created_at`)

## 2. Read-Only Production SQL Audit Queries (Owner to Run in Supabase SQL Editor)

Run these **read-only** queries to inspect your live database security posture before launching:

```sql
-- 1. Confirm RLS is enabled on every public table
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 2. Inspect all RLS policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 3. Check table & column grants for anon / authenticated
SELECT table_name, grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'authenticated')
ORDER BY table_name, grantee, privilege_type;

-- 4. Inspect SECURITY DEFINER functions and confirm fixed search_path
SELECT
  n.nspname AS schema_name,
  p.proname AS function_name,
  p.prosecdef AS is_security_definer,
  p.proconfig AS function_config
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
ORDER BY p.proname;

-- 5. Inspect Realtime publication membership
SELECT schemaname, tablename
FROM pg_publication_tables
WHERE pubname = 'supabase_realtime'
ORDER BY tablename;

-- 6. Inspect storage buckets & policies (if any)
SELECT id, name, public FROM storage.buckets ORDER BY name;
```

## 3. Critical Security Invariants to Confirm in Supabase

1. **`profiles` table**:
   - Regular users **cannot** update their own `is_admin` column or escalate `role` to admin (enforce via column-level grants or trigger/RLS check).
   - `phone` column is **not** exposed to unrelated users (only owner and verified admin should read helper `phone`; `/my-requests` deliberately omits `phone`).
   - Confirm whether `is_admin` checks use a `SECURITY DEFINER` helper function with `SET search_path = public, pg_temp` to avoid recursive RLS policy errors.
2. **`help_requests` table**:
   - Users can insert only with `user_id = auth.uid()` and `status = 'pending'`.
   - Non-admins cannot self-approve (`status = 'approved'`) or edit other users' requests.
   - Helpers/authenticated users can read only `approved` requests (plus their own requests and admin reading all).
   - Confirm `anon` cannot dump private requests if unintended.
3. **`help_interests` table**:
   - Unique constraint on `(request_id, helper_id)` (frontend handles Postgres `23505`).
   - Helper can insert only with `helper_id = auth.uid()` and only on `approved` requests they do not own.
   - Only the helper, the corresponding request owner, and admins can view rows.
4. **`chat_messages` table**:
   - Only `sender_id = auth.uid()` or `receiver_id = auth.uid()` can select rows.
   - Only `sender_id = auth.uid()` (and authorized participant on that `request_id`) can insert, and `sender_id <> receiver_id`.
   - Only `receiver_id = auth.uid()` can update `is_read` (never edit message content/sender/receiver).
5. **`notifications` table**:
   - Users can select and update `is_read` only where `user_id = auth.uid()`.
   - Confirm notifications are created by trusted DB triggers / server logic, not arbitrary cross-user client inserts.
6. **Triggers & Functions**:
   - Every `SECURITY DEFINER` function must explicitly set `search_path` (`SET search_path = public, pg_temp` or empty schema-qualified refs) and revoke `EXECUTE` from `PUBLIC`/`anon` where unnecessary.
7. **Auth & Email**:
   - Confirm email confirmation is enabled.
   - Confirm Supabase password minimum length / complexity aligns with `lib/validation.ts` (8+ chars, upper, lower, digit, symbol).
   - Confirm allowed Redirect URLs in Supabase include `https://<your-production-domain>/login` and `https://<your-production-domain>/reset-password` (plus any staging/preview URLs).

## 4. Backup & Recovery Checklist

- Confirm automated daily backups / Point-in-Time Recovery (PITR) status on your Supabase plan.
- Store exported schema migrations and corresponding rollback scripts under version control (`supabase/migrations/`), ideally synced from your local VS Code workspace before launch.
- Test restoring a backup into a **staging** project (never overwrite production).

## 5. Exact Environment Variables Checklist

Set these in your hosting platform (e.g., Vercel) and local `.env.local` (never commit `.env*`):

| Variable | Public/Secret | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical site origin (e.g., `https://littlehelp.org`) used for auth redirects |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project HTTPS URL (also added to CSP `connect-src`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Supabase publishable/anon key (never put `service_role` in `NEXT_PUBLIC_*`!) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public | Cloudflare Turnstile site key for Login, Register, and Forgot Password |

Server-side secrets (kept strictly inside Supabase/Cloudflare dashboards, **never** in Next.js client code):
- Cloudflare Turnstile **Secret Key** → Supabase Dashboard → Authentication → Bot and Abuse Protection
- SMTP / email provider credentials → Supabase Dashboard → Authentication → SMTP Settings

## 6. Deployment & Local Sync Steps (Owner Action)

1. Reconcile any uncommitted local VS Code changes with this PR branch (`autonomous/production-readiness`) before merging to `main` — do not blindly overwrite local work.
2. Run `npm audit fix` locally (to resolve dev-only `cross-spawn` and `minimatch` advisories) and re-run `npm run verify`.
3. Add `supabase/migrations/` and rollback scripts to the repo if they live in your local VS Code workspace.
4. Review and merge the PR to `main` after verifying CI passes in GitHub Actions (**Little Help Control Center**).
5. Deploy via your hosting platform (Vercel) after setting the 4 `NEXT_PUBLIC_*` env vars above.
6. Run manual end-to-end smoke tests on staging/production: Register (with Turnstile), Confirm Email, Login (with Turnstile), Forgot Password (with Turnstile), Reset Password, Submit Request, Admin Approve/Reject, Helper Interest, Realtime Chat, Read Receipts, Notifications, Logout.
7. Add approved Terms & Conditions, Privacy Policy, and Safety/Reporting pages before public launch.
