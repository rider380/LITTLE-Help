"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { friendlyDataError } from "@/lib/data-errors";
import { isValidUuid } from "@/lib/validation";

type HelpRequest = {
  id: string;
  user_id: string;
  title: string;
  category: string;
  description: string;
  amount: number | null;
  location: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};

export default function AdminPage() {
  const router = useRouter();

  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from("help_requests")
        .select(
          "id, user_id, title, category, description, amount, location, status, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(200);

      if (error) {
        setIsError(true);
        setMessage(
          friendlyDataError(error, "Unable to load help requests right now.")
        );
      } else {
        setRequests((data || []) as HelpRequest[]);
      }
    } catch (error) {
      setIsError(true);
      setMessage(
        friendlyDataError(error, "Unable to load help requests right now.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function checkAdmin() {
      try {
        const { data, error } = await supabase.auth.getUser();

        if (!active) return;

        if (error || !data.user) {
          router.replace("/login");
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("is_admin")
          .eq("id", data.user.id)
          .single();

        if (!active) return;

        if (profileError) {
          setIsError(true);
          setMessage(
            friendlyDataError(
              profileError,
              "Unable to verify administrator access."
            )
          );
          setLoading(false);
          return;
        }

        if (profile?.is_admin !== true) {
          setIsError(true);
          setMessage("Access denied. This account is not an administrator.");
          setLoading(false);
          return;
        }

        setIsAdmin(true);
        await loadRequests();
      } catch (error) {
        if (active) {
          setIsError(true);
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
  }, [router, loadRequests]);

  async function updateStatus(
    id: string,
    status: "approved" | "rejected"
  ) {
    if (!isValidUuid(id) || updatingId) return;

    const confirmed = window.confirm(
      `Are you sure you want to ${status} this request?`
    );

    if (!confirmed) return;

    setUpdatingId(id);
    setMessage("");
    setIsError(false);

    try {
      const { data, error } = await supabase
        .from("help_requests")
        .update({ status })
        .eq("id", id)
        .eq("status", "pending")
        .select("id, status")
        .maybeSingle();

      if (error || !data) {
        setIsError(true);
        setMessage(
          friendlyDataError(
            error,
            "Unable to update this request. It may have already been reviewed or you lack permission."
          )
        );
        return;
      }

      setIsError(false);
      setMessage(`Request successfully ${status}.`);
      await loadRequests();
    } catch (error) {
      setIsError(true);
      setMessage(
        friendlyDataError(error, "Unable to update this request right now.")
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      await supabase.auth.signOut();
      router.replace("/login");
      router.refresh();
    } catch (error) {
      setIsError(true);
      setMessage(friendlyDataError(error, "Unable to sign out right now."));
      setLoggingOut(false);
    }
  }

  const pending = requests.filter((r) => r.status === "pending").length;
  const approved = requests.filter((r) => r.status === "approved").length;
  const rejected = requests.filter((r) => r.status === "rejected").length;

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50">
        <p
          role="status"
          aria-live="polite"
          className="text-lg font-semibold text-emerald-700"
        >
          Verifying Admin Account...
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
    <main className="min-h-screen bg-gray-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <Link href="/" className="text-2xl font-bold text-emerald-700">
            Little<span className="text-gray-900">Help.</span>
          </Link>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/admin/interests"
              className="rounded-xl bg-emerald-700 px-5 py-2 font-semibold text-white hover:bg-emerald-800"
            >
              <span aria-hidden="true">🤝 </span>Helpers Interested
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="rounded-xl border border-red-200 px-5 py-2 font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
            >
              {loggingOut ? "Logging out..." : "Logout"}
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-5 py-12">
        <p className="text-sm font-bold uppercase tracking-wider text-emerald-700">
          Little Help Administration
        </p>

        <h1 className="mt-2 text-3xl font-bold text-gray-900 sm:text-4xl">
          Welcome, Admin! <span aria-hidden="true">👋</span>
        </h1>

        <p className="mt-3 text-gray-500">
          Manage and review help requests submitted by users.
        </p>

        <div className="mt-8 grid gap-5 sm:grid-cols-3">
          <div className="rounded-2xl bg-orange-50 p-6">
            <p className="font-semibold text-orange-700">Pending Requests</p>
            <p className="mt-2 text-3xl font-bold text-orange-900">{pending}</p>
          </div>

          <div className="rounded-2xl bg-emerald-50 p-6">
            <p className="font-semibold text-emerald-700">Approved Requests</p>
            <p className="mt-2 text-3xl font-bold text-emerald-900">
              {approved}
            </p>
          </div>

          <div className="rounded-2xl bg-red-50 p-6">
            <p className="font-semibold text-red-700">Rejected Requests</p>
            <p className="mt-2 text-3xl font-bold text-red-900">{rejected}</p>
          </div>
        </div>

        <div className="mt-12 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold text-gray-900">
            All Help Requests
          </h2>

          <button
            type="button"
            onClick={() => {
              setMessage("");
              setIsError(false);
              void loadRequests();
            }}
            className="rounded-xl border bg-white px-5 py-2 font-semibold hover:bg-gray-100"
          >
            Refresh
          </button>
        </div>

        {message && (
          <div
            role={isError ? "alert" : "status"}
            aria-live={isError ? "assertive" : "polite"}
            className={`mt-5 rounded-xl p-4 ${
              isError
                ? "bg-red-50 text-red-700"
                : "bg-emerald-50 text-emerald-800"
            }`}
          >
            {message}
          </div>
        )}

        {requests.length === 0 && (
          <div className="mt-8 rounded-2xl bg-white p-10 text-center shadow-sm">
            <p aria-hidden="true" className="text-4xl">
              📋
            </p>
            <h3 className="mt-4 text-xl font-bold">No Help Requests Found</h3>
            <p className="mt-2 text-gray-500">
              Submitted requests will appear here.
            </p>
          </div>
        )}

        <div className="mt-8 space-y-6">
          {requests.map((request) => (
            <article
              key={request.id}
              className="rounded-3xl border bg-white p-6 shadow-sm sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-emerald-700">
                    {request.category}
                  </p>
                  <h3 className="mt-2 text-xl font-bold text-gray-900">
                    {request.title}
                  </h3>
                </div>

                <span className="rounded-full bg-gray-100 px-4 py-2 text-xs font-bold">
                  {request.status.toUpperCase()}
                </span>
              </div>

              <p className="mt-5 whitespace-pre-wrap leading-7 text-gray-600">
                {request.description}
              </p>

              <div className="mt-6 grid gap-4 border-t pt-5 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-gray-500">Amount Requested</p>
                  <p className="mt-1 font-semibold">
                    {request.amount !== null
                      ? `₹${Number(request.amount).toLocaleString("en-IN")}`
                      : "Not specified"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">Location</p>
                  <p className="mt-1 font-semibold">{request.location}</p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">Submitted On</p>
                  <p className="mt-1 font-semibold">
                    {new Date(request.created_at).toLocaleDateString("en-IN")}
                  </p>
                </div>
              </div>

              {request.status === "pending" && (
                <div className="mt-7 flex flex-wrap gap-3 border-t pt-6">
                  <button
                    type="button"
                    onClick={() => void updateStatus(request.id, "approved")}
                    disabled={updatingId === request.id}
                    className="rounded-xl bg-emerald-700 px-6 py-3 font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    Approve Request
                  </button>

                  <button
                    type="button"
                    onClick={() => void updateStatus(request.id, "rejected")}
                    disabled={updatingId === request.id}
                    className="rounded-xl bg-red-600 px-6 py-3 font-bold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    Reject Request
                  </button>
                </div>
              )}

              <p className="mt-4 text-xs text-gray-500">
                Request ID: {request.id}
              </p>
            </article>
          ))}
        </div>
      </section>

      <footer className="border-t bg-white py-6 text-center text-sm text-gray-500">
        © 2026 Little Help. Global Helping Platform.
      </footer>
    </main>
  );
}