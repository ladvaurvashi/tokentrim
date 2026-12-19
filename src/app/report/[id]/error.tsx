"use client";

import Link from "next/link";

/** Shown if the report can't be loaded (for example, the database is unreachable). */
export default function ReportError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-24 text-center">
      <h1 className="text-3xl font-semibold tracking-tight text-slate-900">We couldn&apos;t load this report.</h1>
      <p className="mt-3 text-slate-600">Something went wrong on our side. Please try again in a minute.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
        >
          Try again
        </button>
        <Link href="/#calculator" className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50">
          Make your own report
        </Link>
      </div>
    </div>
  );
}
