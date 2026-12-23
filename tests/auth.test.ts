import test from "node:test";
import assert from "node:assert/strict";
import { friendlyAuthError } from "../lib/auth-errors";
import { friendlyDataError, isDuplicateError } from "../lib/data-errors";
import { runAuthSubmission } from "../lib/auth-submission";
import { buildAuthRedirect } from "../lib/site";
import {
  buildContentSecurityPolicy,
  buildSecurityHeaders,
} from "../lib/security-headers";

test("friendlyAuthError handles CAPTCHA, AuthError objects, and avoids leaking raw details", () => {
  assert.match(
    friendlyAuthError(
      new Error("captcha protection: request disallowed (no captcha_token found)"),
      "Fallback"
    ),
    /security verification/i
  );
  assert.match(
    friendlyAuthError({ code: "captcha_failed", message: "raw" }, "Fallback"),
    /security verification/i
  );
  assert.match(
    friendlyAuthError(new Error("Invalid login credentials"), "Fallback"),
    /email or password is incorrect/i
  );
  assert.match(
    friendlyAuthError(new Error("User already registered"), "Fallback"),
    /could not be completed/i
  );
  assert.match(
    friendlyAuthError(new Error("For security purposes, rate limit"), "Fallback"),
    /too many attempts/i
  );
  assert.match(
    friendlyAuthError({ code: "same_password", message: "raw" }, "Fallback"),
    /different from your current password/i
  );
  assert.match(
    friendlyAuthError({ code: "otp_expired", message: "raw" }, "Fallback"),
    /expired/i
  );
  assert.equal(
    friendlyAuthError(new Error("SELECT * FROM secret_table failed"), "Fallback"),
    "Fallback"
  );
  assert.equal(friendlyAuthError("unexpected", "Fallback"), "Fallback");
});

test("friendlyDataError sanitizes database and RLS errors", () => {
  assert.equal(isDuplicateError({ code: "23505", message: "dup" }), true);
  assert.equal(isDuplicateError({ code: "42501", message: "denied" }), false);
  assert.match(
    friendlyDataError(
      { code: "42501", message: 'permission denied for table "help_requests"' },
      "Fallback"
    ),
    /do not have permission/i
  );
  assert.match(
    friendlyDataError({ message: "Failed to fetch" }, "Fallback"),
    /internet connection/i
  );
  assert.equal(
    friendlyDataError(
      { code: "XX000", message: "internal pg stack trace" },
      "Fallback"
    ),
    "Fallback"
  );
});

test("runAuthSubmission handles success, returned error, and thrown errors", async () => {
  const ok = await runAuthSubmission(
    async () => ({ error: null }),
    "Done",
    "Failed",
    friendlyAuthError
  );
  assert.deepEqual(ok, { status: "success", message: "Done" });

  const errResult = await runAuthSubmission(
    async () => ({ error: new Error("Invalid login credentials") }),
    "Done",
    "Failed",
    friendlyAuthError
  );
  assert.equal(errResult.status, "error");
  assert.match(errResult.message, /email or password/i);

  const thrown = await runAuthSubmission(
    async () => {
      throw new Error("Failed to fetch");
    },
    "Done",
    "Failed",
    friendlyAuthError
  );
  assert.equal(thrown.status, "error");
  assert.match(thrown.message, /internet connection/i);
});

test("buildAuthRedirect enforces HTTP/HTTPS and strips extra paths", () => {
  assert.equal(
    buildAuthRedirect("https://littlehelp.org/some/path", "http://localhost:3000", "/reset-password"),
    "https://littlehelp.org/reset-password"
  );
  assert.equal(
    buildAuthRedirect(undefined, "https://preview.littlehelp.org", "/login"),
    "https://preview.littlehelp.org/login"
  );
  assert.throws(() =>
    buildAuthRedirect("javascript:alert(1)", "https://littlehelp.org", "/login")
  );
  assert.throws(() =>
    buildAuthRedirect(undefined, "javascript:alert(1)", "/login")
  );
});

test("security headers include CSP with Turnstile, Supabase, and clickjacking protection", () => {
  const csp = buildContentSecurityPolicy("https://demo.supabase.co");
  assert.match(csp, /challenges\.cloudflare\.com/);
  assert.match(csp, /https:\/\/demo\.supabase\.co/);
  assert.match(csp, /wss:\/\/demo\.supabase\.co/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /object-src 'none'/);
  assert.doesNotMatch(csp, /'unsafe-eval'/);

  const headers = buildSecurityHeaders("https://demo.supabase.co");
  const keys = headers.map((h) => h.key);
  assert.ok(keys.includes("Content-Security-Policy"));
  assert.ok(keys.includes("X-Content-Type-Options"));
  assert.ok(keys.includes("X-Frame-Options"));
  assert.ok(keys.includes("Referrer-Policy"));
  assert.ok(keys.includes("Permissions-Policy"));
  assert.ok(keys.includes("Strict-Transport-Security"));
});
