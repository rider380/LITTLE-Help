"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { friendlyDataError } from "@/lib/data-errors";

type Interest = {
  id: string;
  request_id: string;
  helper_id: string;
  status: string;
  created_at: string;
  helperName: string;
  helperPhone: string;
  helperCountry: string;
  helperRole: string;
  requestTitle: string;
  requestCategory: string;
  requestLocation: string;
  requestAmount: number | null;
};

export default function AdminInterestsPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [interests, setInterests] = useState<Interest[]>([]);
  const [message, setMessage] = useState("");

  const loadInterests = useCallback(async () => {
    setMessage("");

    try {
      const { data: interestData, error: interestError } = await supabase
        .from("help_interests")
        .select("id, request_id, helper_id, status, created_at")
        .order("created_at", { ascending: false })
        .limit(200);

      if (interestError) {
        setMessage(
          friendlyDataError(
            interestError,
            "Unable to load helper interests right now."
          )
        );
        return;
      }

      if (!interestData || interestData.length === 0) {
        setInterests([]);
        return;
      }

      const helperIds = [
        ...new Set(interestData.map((item) => item.helper_id)),
      ];
      const requestIds = [
        ...new Set(interestData.map((item) => item.request_id)),
      ];

      const [profileResult, requestResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, phone, country, role")
          .in("id", helperIds),

        supabase
          .from("help_requests")
          .select("id, title, category, location, amount")
          .in("id", requestIds),
      ]);

      if (profileResult.error || requestResult.error) {
        setMessage(
          friendlyDataError(
            profileResult.error || requestResult.error,
            "Unable to load related helper or request details."
          )
        );
        return;
      }

      const profileMap = new Map(
        (profileResult.data || []).map((profile) => [profile.id, profile])
      );

      const requestMap = new Map(
        (requestResult.data || []).map((request) => [request.id, request])
      );

      const finalData: Interest[] = interestData.map((item) => {
        const helper = profileMap.get(item.helper_id);
        const request = requestMap.get(item.request_id);

        return {
          ...item,
          helperName: helper?.full_name || "Unknown Helper",
          helperPhone: helper?.phone || "Not provided",
          helperCountry: helper?.country || "Not provided",
          helperRole: helper?.role || "Unknown",
          requestTitle: request?.title || "Request unavailable",
          requestCategory: request?.category || "Unknown",
          requestLocation: request?.location || "Not provided",
          requestAmount: request?.amount ?? null,
        };
      });

      setInterests(finalData);
    } catch (error) {
      setMessage(
        friendlyDataError(error, "Unable to load helper interests right now.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function checkAdmin() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (!active) return;

        if (authError || !user) {
          router.replace("/login");
          return;
        }

        const { data: profile, error } = await supabase
          .from("profiles")
          .select("is_admin")
          .eq("id", user.id)
          .single();

        if (!active) return;

        if (error || profile?.is_admin !== true) {
          setMessage("Access denied. Admin account required.");
          setLoading(false);
          return;
        }

        setIsAdmin(true);
        await loadInterests();
      } catch (error) {
        if (active) {
          setMessage(
            friendlyDataError(
              error,
              "Unable to verify administrator access."
            )
          );
          setLoading(false);
        }
      }
    }

    void checkAdmin();

    return () => {
      active = false;
    };
  }, [router, loadInterests]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      await supabase.auth.signOut();
      router.replace("/login");
      router.refresh();
    } catch (error) {
      setMessage(friendlyDataError(error, "Unable to sign out right now."));
      setLoggingOut(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-emerald-50">
        <p
          role="status"
          aria-live="polite"
          className="text-lg font-semibold text-emerald-800"
        >
          Loading Admin Dashboard...
        </p>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 p-6">
        <div
          role="alert"
          className="max-w-lg rounded-2xl bg-white p-8 text-center shadow"
        >
          <h1 className="text-2xl font-bold text-red-600">
            Admin Verification Failed
          </h1>
          <p className="mt-4 text-gray-600">{message}</p>
          <Link
            href="/dashboard"
            className="mt-6 inline-block rounded-xl bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800"
          >
            Back to Dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b bg-white px-6 py-5">
        <div>
          <Link href="/" className="text-2xl font-bold text-emerald-700">
            Little Help
          </Link>
          <p className="text-sm text-gray-500">Admin Dashboard</p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/admin"
            className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
          >
            Admin Home
          </Link>

          <button
            type="button"
            onClick={() => void loadInterests()}
            className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
          >
            Refresh
          </button>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {loggingOut ? "Logging out..." : "Logout"}
          </button>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-10">
        <div className="rounded-2xl bg-gradient-to-r from-emerald-700 to-green-500 p-8 text-white">
          <p className="text-sm font-semibold text-emerald-100">
            ADMIN MANAGEMENT
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            Helpers Interested <span aria-hidden="true">🤝</span>
          </h1>

          <p className="mt-3 text-emerald-50">
            View people who have shown interest in helping approved requests.
          </p>
        </div>

        <div className="mt-8 rounded-xl border bg-white p-6 shadow-sm">
          <p className="text-sm text-gray-500">Total Helpers Interested</p>

          <p className="mt-2 text-3xl font-bold text-emerald-700">
            {interests.length}
          </p>
        </div>

        {message && (
          <div
            role="alert"
            aria-live="assertive"
            className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5 text-red-700"
          >
            {message}
          </div>
        )}

        {!message && interests.length === 0 && (
          <div className="mt-8 rounded-xl border bg-white p-10 text-center">
            <div aria-hidden="true" className="text-4xl">
              🤝
            </div>

            <h2 className="mt-4 text-xl font-bold text-gray-800">
              No Helpers Interested Yet
            </h2>

            <p className="mt-2 text-gray-500">
              When someone clicks Help Now, their details will appear here.
            </p>
          </div>
        )}

        {!message && interests.length > 0 && (
          <div className="mt-8 space-y-6">
            {interests.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border bg-white p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                    {item.requestCategory}
                  </span>

                  <span className="rounded-full bg-yellow-100 px-3 py-1 text-xs font-semibold text-yellow-800">
                    {item.status.toUpperCase()}
                  </span>
                </div>

                <h2 className="mt-5 text-xl font-bold text-gray-800">
                  {item.requestTitle}
                </h2>

                <div className="mt-5 rounded-xl bg-slate-50 p-5">
                  <h3 className="font-bold text-emerald-700">Helper Details</h3>

                  <div className="mt-3 space-y-2 text-sm text-gray-700">
                    <p>
                      <strong>Name:</strong> {item.helperName}
                    </p>

                    <p>
                      <strong>Phone:</strong> {item.helperPhone}
                    </p>

                    <p>
                      <strong>Country:</strong> {item.helperCountry}
                    </p>

                    <p>
                      <strong>Account Type:</strong> {item.helperRole}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2 text-sm text-gray-600">
                  <p>
                    <strong>Request Location:</strong> {item.requestLocation}
                  </p>

                  {item.requestAmount !== null && (
                    <p>
                      <strong>Requested Amount:</strong> ₹
                      {Number(item.requestAmount).toLocaleString("en-IN")}
                    </p>
                  )}

                  <p>
                    <strong>Interest Submitted:</strong>{" "}
                    {new Date(item.created_at).toLocaleDateString("en-IN")}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer className="border-t bg-white py-5 text-center text-sm text-gray-500">
        © 2026 Little Help. Together, We Can Change Lives.
      </footer>
    </main>
  );
}