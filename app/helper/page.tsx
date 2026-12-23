"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { friendlyDataError, isDuplicateError } from "@/lib/data-errors";
import { isValidUuid } from "@/lib/validation";
import NotificationBell from "@/app/components/NotificationBell";

type HelpRequest = {
  id: string;
  user_id: string;
  title: string;
  category: string;
  description: string;
  amount: number | null;
  location: string;
  created_at: string;
};

export default function HelperPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [interestedIds, setInterestedIds] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [name, setName] = useState("Helper");
  const [savingId, setSavingId] = useState("");
  const [currentUserId, setCurrentUserId] = useState("");

  const loadRequests = useCallback(async (userId: string) => {
    setMessage("");
    setIsError(false);

    try {
      const [requestResult, interestResult] = await Promise.all([
        supabase
          .from("help_requests")
          .select(
            "id, user_id, title, category, description, amount, location, created_at"
          )
          .eq("status", "approved")
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("help_interests")
          .select("request_id")
          .eq("helper_id", userId)
          .limit(200),
      ]);

      if (requestResult.error) {
        setIsError(true);
        setMessage(
          friendlyDataError(
            requestResult.error,
            "Unable to load help requests right now."
          )
        );
        setRequests([]);
        return;
      }

      if (interestResult.error) {
        setIsError(true);
        setMessage(
          friendlyDataError(
            interestResult.error,
            "Unable to load your submitted interests right now."
          )
        );
        return;
      }

      setRequests((requestResult.data || []) as HelpRequest[]);
      setInterestedIds(
        (interestResult.data || []).map((item) => item.request_id)
      );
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

    async function checkUser() {
      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (!active) return;

        if (authError || !authData.user) {
          router.replace("/login");
          return;
        }

        setCurrentUserId(authData.user.id);

        const { data: profile, error } = await supabase
          .from("profiles")
          .select("full_name, role")
          .eq("id", authData.user.id)
          .single();

        if (!active) return;

        if (error || !profile) {
          setIsError(true);
          setMessage(
            friendlyDataError(error, "Unable to load your profile right now.")
          );
          setLoading(false);
          return;
        }

        setName(profile.full_name || "Helper");

        if (profile.role !== "helper" && profile.role !== "both") {
          setIsAuthorized(false);
          setIsError(true);
          setMessage("Please login with a Helper account.");
          setLoading(false);
          return;
        }

        setIsAuthorized(true);
        await loadRequests(authData.user.id);
      } catch (error) {
        if (active) {
          setIsError(true);
          setMessage(
            friendlyDataError(error, "Unable to verify your account right now.")
          );
          setLoading(false);
        }
      }
    }

    void checkUser();

    return () => {
      active = false;
    };
  }, [router, loadRequests]);

  async function handleHelpNow(requestId: string) {
    if (!currentUserId || savingId || !isValidUuid(requestId)) return;

    setSavingId(requestId);
    setMessage("");
    setIsError(false);

    try {
      const { error } = await supabase.from("help_interests").insert({
        request_id: requestId,
        helper_id: currentUserId,
      });

      if (error) {
        if (isDuplicateError(error)) {
          setInterestedIds((old) => [...new Set([...old, requestId])]);
          setMessage("You have already shown interest.");
        } else {
          setIsError(true);
          setMessage(
            friendlyDataError(
              error,
              "Unable to submit your interest right now. Please try again."
            )
          );
        }
      } else {
        setInterestedIds((old) => [...new Set([...old, requestId])]);
        setMessage("Your interest was submitted successfully.");
      }
    } catch (error) {
      setIsError(true);
      setMessage(
        friendlyDataError(
          error,
          "Unable to submit your interest right now. Please try again."
        )
      );
    } finally {
      setSavingId("");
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
      setMessage(
        friendlyDataError(error, "Unable to sign out right now.")
      );
      setLoggingOut(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-emerald-50">
        <p
          role="status"
          aria-live="polite"
          className="font-semibold text-emerald-800"
        >
          Loading Helper Dashboard...
        </p>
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
          <p className="text-sm text-gray-500">Global Helping Platform</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <NotificationBell />

          <Link
            href="/my-chats"
            className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            My Chats
          </Link>

          <Link
            href="/dashboard"
            className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Dashboard
          </Link>

          {isAuthorized && (
            <button
              type="button"
              onClick={() => void loadRequests(currentUserId)}
              className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
            >
              Refresh
            </button>
          )}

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
          <p className="text-sm text-emerald-100">HELPER DASHBOARD</p>

          <h1 className="mt-2 text-3xl font-bold">Welcome, {name}!</h1>

          <p className="mt-3">Your kindness can make a difference.</p>
        </div>

        {message && (
          <div
            role={isError ? "alert" : "status"}
            aria-live={isError ? "assertive" : "polite"}
            className={`mt-6 rounded-xl border p-4 ${
              isError
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {message}
          </div>
        )}

        {isAuthorized && (
          <>
            <div className="mt-8 rounded-xl border bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-gray-800">
                Approved Help Requests
              </h2>

              <p className="mt-5 text-2xl font-bold text-emerald-700">
                {requests.length}
              </p>

              <p className="text-sm text-gray-500">
                Approved Requests Available
              </p>
            </div>

            {requests.length === 0 && !isError && (
              <div className="mt-8 rounded-xl border bg-white p-10 text-center text-gray-600">
                No approved help requests are available right now.
              </div>
            )}

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {requests.map((request) => {
                const alreadyInterested = interestedIds.includes(request.id);
                const isOwnRequest = request.user_id === currentUserId;
                const canChat =
                  isValidUuid(request.id) && isValidUuid(request.user_id);

                return (
                  <article
                    key={request.id}
                    className="rounded-xl border bg-white p-6 shadow-sm"
                  >
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                      {request.category}
                    </span>

                    <span className="ml-2 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                      Approved
                    </span>

                    <h3 className="mt-4 text-xl font-bold text-gray-800">
                      {request.title}
                    </h3>

                    <p className="mt-3 whitespace-pre-wrap text-sm text-gray-600">
                      {request.description}
                    </p>

                    <div className="mt-5 space-y-2 border-t pt-4 text-sm text-gray-600">
                      <p>
                        <strong>Location:</strong> {request.location}
                      </p>

                      {request.amount !== null && (
                        <p>
                          <strong>Requested Amount:</strong> ₹
                          {Number(request.amount).toLocaleString("en-IN")}
                        </p>
                      )}

                      <p>
                        <strong>Submitted:</strong>{" "}
                        {new Date(request.created_at).toLocaleDateString(
                          "en-IN"
                        )}
                      </p>
                    </div>

                    {!isOwnRequest && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleHelpNow(request.id)}
                          disabled={alreadyInterested || savingId === request.id}
                          className="mt-6 w-full rounded-lg bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700 disabled:bg-gray-400"
                        >
                          {savingId === request.id
                            ? "Submitting..."
                            : alreadyInterested
                              ? "Interest Submitted ✓"
                              : "Help Now"}
                        </button>

                        {alreadyInterested && canChat && (
                          <Link
                            href={`/chat?request=${encodeURIComponent(request.id)}&user=${encodeURIComponent(request.user_id)}`}
                            className="mt-3 block w-full rounded-lg bg-blue-700 px-5 py-3 text-center font-semibold text-white hover:bg-blue-800"
                          >
                            <span aria-hidden="true">💬 </span>Chat Now
                          </Link>
                        )}
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>

      <footer className="border-t bg-white py-5 text-center text-sm text-gray-500">
        © 2026 Little Help. Together, We Can Change Lives.
      </footer>
    </main>
  );
}