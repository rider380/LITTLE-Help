import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-5 py-12">
      <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-bold uppercase tracking-wider text-emerald-700">
          404 — Page Not Found
        </p>

        <h1 className="mt-4 text-2xl font-bold text-gray-900">
          We could not find that page
        </h1>

        <p className="mt-3 text-sm leading-6 text-gray-600">
          The page you are looking for may have moved or does not exist.
        </p>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
          >
            Go Home
          </Link>

          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
