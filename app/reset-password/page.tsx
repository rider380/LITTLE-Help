"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { validatePassword } from "@/lib/validation";
import { friendlyAuthError } from "@/lib/auth-errors";
import { runAuthSubmission } from "@/lib/auth-submission";
import { useHydrated } from "@/lib/use-hydrated";

export default function ResetPasswordPage() {
  const router = useRouter();
  const formReady = useHydrated();

  const [checkingSession, setCheckingSession] = useState(true);
  const [hasValidSession, setHasValidSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const submissionInProgress = useRef(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe: () => void } | undefined;

    async function verifyRecoverySession() {
      try {
        const {
          data: { subscription: authSubscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
          if (!active) return;
          if (
            (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") &&
            session?.user
          ) {
            setHasValidSession(true);
            setCheckingSession(false);
          }
        });

        subscription = authSubscription;

        const { data, error } = await supabase.auth.getUser();
        if (!active) return;

        if (!error && data.user) {
          setHasValidSession(true);
        } else {
          setHasValidSession(false);
          setErrorMessage(
            "Your password reset link is invalid or has expired. Please request a new reset link."
          );
        }
      } catch (error) {
        if (!active) return;
        setHasValidSession(false);
        setErrorMessage(
          friendlyAuthError(
            error,
            "Unable to verify your password reset link. Please request a new one."
          )
        );
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    }

    void verifyRecoverySession();

    return () => {
      active = false;
      subscription?.unsubscribe();
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  async function handleResetPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!formReady || !hasValidSession || submissionInProgress.current) return;

    setMessage("");
    setErrorMessage("");

    const passwordError = validatePassword(password);
    if (passwordError) {
      setErrorMessage(passwordError);
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    submissionInProgress.current = true;
    setLoading(true);

    try {
      const outcome = await runAuthSubmission(
        () => supabase.auth.updateUser({ password }),
        "Password updated successfully! Redirecting to login...",
        "Unable to update your password right now. Please try again.",
        friendlyAuthError
      );

      if (outcome.status === "error") {
        setErrorMessage(outcome.message);
        return;
      }

      setMessage(outcome.message);
      setPassword("");
      setConfirmPassword("");

      redirectTimerRef.current = setTimeout(() => {
        router.push("/login");
      }, 2000);
    } finally {
      submissionInProgress.current = false;
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border bg-white p-8 shadow-sm">
        <Link href="/" className="text-2xl font-bold text-emerald-700">
          Little<span className="text-gray-900">Help.</span>
        </Link>

        <h1 className="mt-8 text-3xl font-bold text-gray-900">
          Reset Password
        </h1>

        <p className="mt-3 text-sm text-gray-500">
          Create a new password for your Little Help account.
        </p>

        {checkingSession ? (
          <p
            role="status"
            aria-live="polite"
            className="mt-8 rounded-xl bg-emerald-50 p-4 text-center text-sm font-medium text-emerald-800"
          >
            Verifying your reset link...
          </p>
        ) : !hasValidSession ? (
          <div className="mt-8 space-y-5">
            <p
              role="alert"
              aria-live="assertive"
              className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
            >
              {errorMessage ||
                "Your password reset link is invalid or has expired. Please request a new reset link."}
            </p>

            <Link
              href="/forgot-password"
              className="block w-full rounded-xl bg-emerald-700 px-5 py-3 text-center font-bold text-white hover:bg-emerald-800"
            >
              Request New Reset Link
            </Link>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={handleResetPassword}
            aria-busy={!formReady || loading}
            className="mt-8 space-y-5"
          >
            <div>
              <label
                htmlFor="reset-password"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                New Password
              </label>

              <input
                id="reset-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                aria-describedby="reset-password-help"
                required
                className="min-h-12 w-full rounded-xl border px-4 py-3 outline-none focus:border-emerald-600"
              />
              <p
                id="reset-password-help"
                className="mt-1.5 text-xs text-gray-500"
              >
                Use at least 8 characters with uppercase, lowercase, a number,
                and a special symbol.
              </p>
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Confirm New Password
              </label>

              <input
                id="reset-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                required
                className="min-h-12 w-full rounded-xl border px-4 py-3 outline-none focus:border-emerald-600"
              />
            </div>

            {errorMessage && (
              <p
                role="alert"
                aria-live="assertive"
                className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
              >
                {errorMessage}
              </p>
            )}

            {message && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-xl bg-green-50 p-3 text-sm text-green-700"
              >
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={!formReady || loading}
              className="min-h-12 w-full rounded-xl bg-emerald-700 px-5 py-3 font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {loading ? "Updating..." : "Update Password"}
            </button>
          </form>
        )}

        <Link
          href="/login"
          className="mt-6 block text-center text-sm font-semibold text-emerald-700 hover:underline"
        >
          Back to Login
        </Link>
      </div>
    </main>
  );
}