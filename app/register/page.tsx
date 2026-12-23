"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { normalizeEmail, validateRegistration } from "@/lib/validation";
import { runAuthSubmission } from "@/lib/auth-submission";
import { friendlyAuthError } from "@/lib/auth-errors";
import { buildAuthRedirect } from "@/lib/site";
import { useHydrated } from "@/lib/use-hydrated";
import TurnstileCaptcha from "@/app/components/TurnstileCaptcha";

export default function RegisterPage() {
  const formReady = useHydrated();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [role, setRole] = useState("seeker");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const captchaTokenRef = useRef("");
  const [captchaWidgetKey, setCaptchaWidgetKey] = useState(0);
  const submissionInProgress = useRef(false);

  function handleCaptchaToken(token: string) {
    captchaTokenRef.current = token;
  }

  async function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!formReady || submissionInProgress.current) return;

    setMessage("");
    setError("");

    const validationError = validateRegistration({
      name,
      email,
      phone,
      country,
      role,
      password,
      confirmPassword,
      terms,
    });

    if (validationError) {
      setError(validationError);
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
          supabase.auth.signUp({
            email: normalizeEmail(email),
            password,
            options: {
              emailRedirectTo: buildAuthRedirect(
                process.env.NEXT_PUBLIC_SITE_URL,
                window.location.origin,
                "/login"
              ),
              captchaToken,
              data: {
                full_name: name.trim(),
                phone: phone.trim(),
                country: country.trim(),
                role,
              },
            },
          }),
        "Account request received. If eligible, please check your email inbox and spam folder to confirm your account.",
        "Unable to create your account right now. Please try again.",
        friendlyAuthError
      );

      if (outcome.status === "success") {
        setMessage(outcome.message);
        setPassword("");
        setConfirmPassword("");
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
    <main className="min-h-screen bg-gradient-to-br from-green-50 to-white px-4 py-12">
      <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 shadow-xl">
        <div className="mb-8 text-center">
          <Link href="/" className="text-3xl font-bold text-green-700">
            Little Help
          </Link>

          <h1 className="mt-5 text-2xl font-bold text-gray-800">
            Create Your Account
          </h1>

          <p className="mt-2 text-gray-500">
            Together, We Can Make a Difference.
          </p>
        </div>

        <form
          noValidate
          onSubmit={handleRegister}
          aria-busy={!formReady || loading}
          className="space-y-5"
        >
          <div>
            <label
              htmlFor="register-name"
              className="mb-2 block font-medium text-gray-700"
            >
              Full Name
            </label>
            <input
              id="register-name"
              type="text"
              required
              maxLength={100}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              className="min-h-12 w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-2 block font-medium text-gray-700"
            >
              Email Address
            </label>
            <input
              id="register-email"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="min-h-12 w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
            />
          </div>

          <div>
            <label
              htmlFor="register-phone"
              className="mb-2 block font-medium text-gray-700"
            >
              Phone Number
            </label>
            <input
              id="register-phone"
              type="tel"
              required
              maxLength={30}
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter your phone number"
              className="min-h-12 w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
            />
          </div>

          <div>
            <label
              htmlFor="register-country"
              className="mb-2 block font-medium text-gray-700"
            >
              Country
            </label>
            <input
              id="register-country"
              type="text"
              required
              maxLength={100}
              autoComplete="country-name"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="Enter your country"
              className="min-h-12 w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
            />
          </div>

          <fieldset>
            <legend className="mb-3 block font-medium text-gray-700">
              I want to
            </legend>

            <div className="space-y-3">
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border p-4">
                <input
                  type="radio"
                  name="role"
                  value="seeker"
                  checked={role === "seeker"}
                  onChange={(e) => setRole(e.target.value)}
                />
                <span className="font-medium text-gray-700">I Need Help</span>
              </label>

              <label className="flex cursor-pointer items-center gap-3 rounded-lg border p-4">
                <input
                  type="radio"
                  name="role"
                  value="helper"
                  checked={role === "helper"}
                  onChange={(e) => setRole(e.target.value)}
                />
                <span className="font-medium text-gray-700">
                  I Want to Help
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-3 rounded-lg border p-4">
                <input
                  type="radio"
                  name="role"
                  value="both"
                  checked={role === "both"}
                  onChange={(e) => setRole(e.target.value)}
                />
                <span className="font-medium text-gray-700">
                  Both – I Need Help &amp; I Want to Help
                </span>
              </label>
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="register-password"
              className="mb-2 block font-medium text-gray-700"
            >
              Password
            </label>
            <input
              id="register-password"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              aria-describedby="register-password-help"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="min-h-12 w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
            />
            <p
              id="register-password-help"
              className="mt-1.5 text-xs text-gray-500"
            >
              Use at least 8 characters with uppercase, lowercase, a number, and
              a special symbol.
            </p>
          </div>

          <div>
            <label
              htmlFor="register-confirm-password"
              className="mb-2 block font-medium text-gray-700"
            >
              Confirm Password
            </label>
            <input
              id="register-confirm-password"
              type="password"
              required
              maxLength={128}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm your password"
              className="min-h-12 w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
            />
          </div>

          <label className="flex items-start gap-3 text-sm text-gray-600">
            <input
              id="register-terms"
              type="checkbox"
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
              className="mt-1"
            />
            <span>
              I agree to the Terms and Conditions and Privacy Policy.
            </span>
          </label>

          <TurnstileCaptcha
            key={captchaWidgetKey}
            onToken={handleCaptchaToken}
          />

          {error && (
            <p
              role="alert"
              aria-live="assertive"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          {message && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-lg bg-green-50 p-3 text-sm text-green-700"
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={!formReady || loading}
            className="min-h-12 w-full rounded-lg bg-green-700 py-3 font-semibold text-white transition hover:bg-green-800 disabled:opacity-60"
          >
            {!formReady
              ? "Loading Form..."
              : loading
                ? "Creating Account..."
                : "Create My Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-gray-600">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-green-700">
            Login
          </Link>
        </p>

        <div className="mt-4 text-center">
          <Link href="/" className="text-sm text-gray-500 hover:text-green-700">
            ← Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}