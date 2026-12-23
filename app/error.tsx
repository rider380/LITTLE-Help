"use client";

import Link from "next/link";

export default function ErrorBoundary({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : undefined;

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-5 py-12">
      <div
        role="alert"
        className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-8 text-center shadow-sm"
      >
        <p className="text-sm font-bold uppercase tracking-wider text-emerald-700">
          Little Help
        </p>

        <h1 className="mt-4 text-2xl font-bold text-gray-900">
          Something went wrong
        </h1>

        <p className="mt-3 text-sm leading-6 text-gray-600">
          We ran into an unexpected problem loading this page. Please try again
          or return to the home page.
        </p>

        {digest && (
          <p className="mt-3 text-xs text-gray-400">Reference ID: {digest}</p>
        )}

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="min-h-11 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
          >
            Try Again
          </button>

          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Return Home
          </Link>
        </div>
      </div>
    </main>
  );
}
