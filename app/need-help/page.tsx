"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { REQUEST_CATEGORIES, validateHelpRequest } from "@/lib/validation";
import { friendlyDataError } from "@/lib/data-errors";

export default function NeedHelpPage() {
  const router = useRouter();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>(REQUEST_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [location, setLocation] = useState("");

  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkAuth() {
      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (!active) return;

        if (error || !user) {
          router.replace("/login");
          return;
        }
      } catch (error) {
        if (!active) return;
        setIsError(true);
        setMessage(
          friendlyDataError(
            error,
            "Unable to verify your session. Please try again."
          )
        );
      } finally {
        if (active) {
          setCheckingAuth(false);
        }
      }
    }

    void checkAuth();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;

    setMessage("");
    setIsError(false);

    const validationError = validateHelpRequest({
      title,
      category,
      description,
      amount,
      location,
    });

    if (validationError) {
      setIsError(true);
      setMessage(validationError);
      return;
    }

    setLoading(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.push("/login");
        return;
      }

      const { error } = await supabase.from("help_requests").insert({
        user_id: user.id,
        title: title.trim(),
        category,
        description: description.trim(),
        amount: amount.trim() ? Number(amount) : null,
        location: location.trim(),
        status: "pending",
      });

      if (error) {
        setIsError(true);
        setMessage(
          friendlyDataError(
            error,
            "Unable to submit your help request right now. Please try again."
          )
        );
        return;
      }

      setMessage(
        "Your help request has been submitted successfully. It is waiting for review."
      );

      setTitle("");
      setCategory(REQUEST_CATEGORIES[0]);
      setDescription("");
      setAmount("");
      setLocation("");
    } catch (error) {
      setIsError(true);
      setMessage(
        friendlyDataError(
          error,
          "Unable to submit your help request right now. Please try again."
        )
      );
    } finally {
      setLoading(false);
    }
  }

  if (checkingAuth) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 px-5">
        <p
          role="status"
          aria-live="polite"
          className="font-semibold text-emerald-700"
        >
          Verifying your account...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-5 py-12">
      <div className="mx-auto max-w-2xl">
        <Link
          href="/dashboard"
          className="font-semibold text-emerald-700 hover:underline"
        >
          ← Back to Dashboard
        </Link>

        <div className="mt-6 rounded-3xl border border-gray-100 bg-white p-7 shadow-lg sm:p-10">
          <div className="text-center">
            <div aria-hidden="true" className="text-5xl">
              🤝
            </div>

            <h1 className="mt-5 text-3xl font-bold text-gray-900">
              Request Help
            </h1>

            <p className="mt-3 text-gray-500">
              Tell us what support you need. Our team will review your request.
            </p>
          </div>

          <form
            noValidate
            onSubmit={handleSubmit}
            aria-busy={loading}
            className="mt-8 space-y-6"
          >
            <div>
              <label
                htmlFor="request-title"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Request Title
              </label>

              <input
                id="request-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Example: Need help for education"
                required
                minLength={3}
                maxLength={150}
                className="min-h-12 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label
                htmlFor="request-category"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Help Category
              </label>

              <select
                id="request-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
                className="min-h-12 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              >
                {REQUEST_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="request-description"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Describe Your Need
              </label>

              <textarea
                id="request-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain why you need help and how it will be used..."
                required
                minLength={20}
                maxLength={3000}
                rows={5}
                aria-describedby="request-description-help"
                className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />

              <p
                id="request-description-help"
                className="mt-2 text-xs text-gray-500"
              >
                Minimum 20 characters ({description.trim().length}/3000).
              </p>
            </div>

            <div>
              <label
                htmlFor="request-amount"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Amount Needed (INR) – Optional
              </label>

              <input
                id="request-amount"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Example: 5000"
                min="1"
                max="1000000000"
                step="0.01"
                className="min-h-12 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label
                htmlFor="request-location"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Your Location
              </label>

              <input
                id="request-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City, State, Country"
                required
                minLength={2}
                maxLength={200}
                className="min-h-12 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            {message && (
              <div
                role={isError ? "alert" : "status"}
                aria-live={isError ? "assertive" : "polite"}
                className={
                  isError
                    ? "rounded-xl bg-red-50 p-4 text-sm text-red-700"
                    : "rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800"
                }
              >
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="min-h-12 w-full rounded-xl bg-emerald-700 py-4 font-bold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Submitting..." : "Submit Help Request →"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs leading-5 text-gray-500">
            Your request will remain pending until it is reviewed and approved.
          </p>
        </div>
      </div>
    </main>
  );
}