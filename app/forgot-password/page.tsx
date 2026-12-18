"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { isValidEmail, normalizeEmail } from "@/lib/validation";
import { runAuthSubmission } from "@/lib/auth-submission";
import { friendlyAuthError } from "@/lib/auth-errors";
import { useHydrated } from "@/lib/use-hydrated";
import { buildAuthRedirect } from "@/lib/site";
import TurnstileCaptcha from "@/app/components/TurnstileCaptcha";

export default function ForgotPasswordPage() {
  const formReady = useHydrated();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const captchaTokenRef = useRef("");
  const [captchaWidgetKey, setCaptchaWidgetKey] = useState(0);
  const submissionInProgress = useRef(false);

  function handleCaptchaToken(token: string) {
    captchaTokenRef.current = token;
  }

  async function handleReset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!formReady || submissionInProgress.current) return;

    setMessage("");
    setError("");

    if (!isValidEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    const captchaToken = captchaTokenRef.current;
    if (!captchaToken) {
      setError("Please complete the security verification.");
      return;
    }

    submissionInProgress.current = true;
    setLoading(true);

    try {
      const outcome = await runAuthSubmission(
        () =>
          supabase.auth.resetPasswordForEmail(
            normalizeEmail(email),
            {
              redirectTo: buildAuthRedirect(
                process.env.NEXT_PUBLIC_SITE_URL,
                window.location.origin,
                "/reset-password"
              ),
              captchaToken,
            }
          ),
        "Password reset link requested. Please check your email inbox and spam folder.",
          "Unable to request a reset link right now. Please try again.",
          friendlyAuthError
      );

      if (outcome.status === "success") {
        setMessage(outcome.message);
      } else {
        setError(outcome.message);
      }
    } finally {
      submissionInProgress.current = false;
      setLoading(false);
      captchaTokenRef.current = "";
      setCaptchaWidgetKey((key) => key + 1);
    }
  }
  return (
    <main className="flex min-h-screen items-start justify-center bg-gray-50 px-4 py-8 sm:items-center sm:py-10">
      <div className="w-full max-w-md rounded-3xl border bg-white p-6 shadow-sm sm:p-8">
        <Link
          href="/"
          className="text-2xl font-bold text-emerald-700"
        >
          Little<span className="text-gray-900">Help.</span>
        </Link>

        <h1 className="mt-8 text-2xl font-bold text-gray-900">
          Forgot Password?
        </h1>

        <p className="mt-3 text-sm leading-6 text-gray-500">
          Enter your registered email address. We will request a password
          reset link for your account.
        </p>

        <form
          noValidate
          onSubmit={handleReset}
          aria-busy={!formReady || loading}
          className="mt-7 space-y-5"
        >
          <div>
            <label
              htmlFor="forgot-email"
              className="mb-2 block text-sm font-semibold text-gray-700"
            >
              Email Address
            </label>

            <input
              id="forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              autoComplete="email"
              inputMode="email"
              enterKeyHint="send"
              spellCheck={false}
              className="min-h-12 w-full rounded-xl border px-4 py-3 text-base outline-none focus:border-emerald-600"
            />
          </div>

          <TurnstileCaptcha
            key={captchaWidgetKey}
            onToken={handleCaptchaToken}
          />

          {message && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl bg-green-50 p-3 text-sm text-green-700"
            >
              {message}
            </p>
          )}

          {error && (
            <p
              role="alert"
              aria-live="assertive"
              className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!formReady || loading}
            aria-live="polite"
            className="min-h-12 w-full rounded-xl bg-emerald-700 px-5 py-3 font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {!formReady
              ? "Loading Form..."
              : loading
                ? "Sending..."
                : "Send Reset Link"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link
            href="/login"
            className="text-sm font-semibold text-emerald-700 hover:underline"
          >
            ← Back to Login
          </Link>
        </div>
      </div>
    </main>
  );
}
