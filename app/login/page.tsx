"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { isValidEmail, normalizeEmail } from "@/lib/validation";
import { runAuthSubmission } from "@/lib/auth-submission";
import { friendlyAuthError } from "@/lib/auth-errors";
import { useHydrated } from "@/lib/use-hydrated";
import TurnstileCaptcha from "@/app/components/TurnstileCaptcha";

export default function LoginPage() {
  const router = useRouter();
  const formReady = useHydrated();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const captchaTokenRef = useRef("");
  const [captchaWidgetKey, setCaptchaWidgetKey] = useState(0);
  const submissionInProgress = useRef(false);

  function handleCaptchaToken(token: string) {
    captchaTokenRef.current = token;
  }

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!formReady || submissionInProgress.current) return;

    setMessage("");
    setIsError(false);

    if (!isValidEmail(email)) {
      setIsError(true);
      setMessage("Please enter a valid email address.");
      return;
    }

    if (!password) {
      setIsError(true);
      setMessage("Please enter your password.");
      return;
    }

    const captchaToken = captchaTokenRef.current;
    if (!captchaToken) {
      setIsError(true);
      setMessage("Please complete the security verification.");
      return;
    }

    submissionInProgress.current = true;
    setLoading(true);

    try {
      const outcome = await runAuthSubmission(
        () =>
          supabase.auth.signInWithPassword({
            email: normalizeEmail(email),
            password,
            options: {
              captchaToken,
            },
          }),
        "Login successful! Redirecting...",
        "Unable to sign in right now. Please try again.",
        friendlyAuthError
      );

      if (outcome.status === "error") {
        setIsError(true);
        setMessage(outcome.message);
        return;
      }

      setMessage(outcome.message);
      router.push("/dashboard");
      router.refresh();
    } finally {
      submissionInProgress.current = false;
      setLoading(false);
      captchaTokenRef.current = "";
      setCaptchaWidgetKey((key) => key + 1);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-orange-50 px-5 py-12">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-8 block text-center text-3xl font-bold text-emerald-700"
        >
          Little<span className="text-gray-900">Help.</span>
        </Link>

        <div className="rounded-3xl border border-gray-100 bg-white p-8 shadow-xl sm:p-10">
          <div className="text-center">
            <div aria-hidden="true" className="text-5xl">
              🤝
            </div>

            <h1 className="mt-5 text-3xl font-bold text-gray-900">
              Welcome Back!
            </h1>

            <p className="mt-3 text-gray-500">
              Login to your Little Help account.
            </p>
          </div>

          <form
            noValidate
            onSubmit={handleLogin}
            aria-busy={!formReady || loading}
            className="mt-8 space-y-5"
          >
            <div>
              <label
                htmlFor="login-email"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Email Address
              </label>

              <input
                id="login-email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                inputMode="email"
                spellCheck={false}
                required
                className="min-h-12 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Password
              </label>

              <input
                id="login-password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                className="min-h-12 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div className="text-right">
              <Link
                href="/forgot-password"
                className="text-sm font-semibold text-emerald-700 hover:underline"
              >
                Forgot Password?
              </Link>
            </div>

            <TurnstileCaptcha
              key={captchaWidgetKey}
              onToken={handleCaptchaToken}
            />

            {message && (
              <div
                role={isError ? "alert" : "status"}
                aria-live={isError ? "assertive" : "polite"}
                className={`rounded-xl p-3 text-sm ${
                  isError
                    ? "bg-red-50 text-red-700"
                    : "bg-emerald-50 text-emerald-800"
                }`}
              >
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={!formReady || loading}
              className="min-h-12 w-full rounded-xl bg-emerald-700 py-3.5 font-bold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {!formReady
                ? "Loading Form..."
                : loading
                  ? "Logging in..."
                  : "Login →"}
            </button>
          </form>

          <div className="my-7 flex items-center gap-4">
            <div className="h-px flex-1 bg-gray-200" />
            <span className="text-sm text-gray-400">OR</span>
            <div className="h-px flex-1 bg-gray-200" />
          </div>

          <p className="text-center text-sm text-gray-600">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="font-bold text-emerald-700 hover:underline"
            >
              Create Account
            </Link>
          </p>
        </div>

        <Link
          href="/"
          className="mt-7 block text-center text-sm font-medium text-gray-500 hover:text-emerald-700"
        >
          ← Back to Home
        </Link>
      </div>
    </main>
  );
}