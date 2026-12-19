import Link from "next/link";

export default function ReportNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="font-mono text-sm font-semibold text-emerald-700">404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">We couldn&apos;t find that report.</h1>
      <p className="mt-3 text-slate-600">
        The link may be mistyped or incomplete. Report links are long and random, so check you copied all of it.
      </p>
      <Link
        href="/#calculator"
        className="mt-8 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
      >
        Make your own report <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
