"use client";

import { useEffect, useRef, useState } from "react";
import type { WorkloadLine } from "@/lib/domain/types";
import { METERLINE_DISCOUNT } from "@/lib/engine/assumptions";
import type { Report } from "@/lib/engine/report";
import { usd } from "@/lib/format";
import { AnimatedNumber } from "./AnimatedNumber";
import type { LeadIntent } from "@/lib/leads/schema";
import { LeadCapture } from "./LeadCapture";
import { LeverChart } from "./LeverChart";
import { ShareBar } from "./ShareBar";
import { LineBreakdown } from "./LineBreakdown";

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function Headline({ report }: { report: Report }) {
  const share = pct(report.monthlySavings, report.currentMonthly);
  // In the low state the saving is not the story, so the tile is not highlighted.
  const muted = report.verdict === "low";
  const tile = muted ? "border-slate-200 bg-white" : "border-emerald-200 bg-emerald-50";
  const ink = muted ? "text-slate-900" : "text-emerald-900";
  return (
    <dl className="grid gap-3 sm:grid-cols-3">
      <div className="animate-rise rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <dt className="text-sm text-slate-600">Spend today</dt>
        <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
          <AnimatedNumber value={report.currentMonthly} format={usd} />
          <span className="text-sm font-normal text-slate-500">/mo</span>
        </dd>
      </div>
      <div className="animate-rise rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <dt className="text-sm text-slate-600">After optimising</dt>
        <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
          <AnimatedNumber value={report.optimisedMonthly} format={usd} />
          <span className="text-sm font-normal text-slate-500">/mo</span>
        </dd>
      </div>
      <div className={`animate-rise rounded-2xl border p-5 shadow-sm ${tile}`}>
        <dt className={`text-sm ${ink}`}>You could save</dt>
        <dd className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${ink}`}>
          <AnimatedNumber value={report.annualSavings} format={usd} />
          <span className="text-sm font-normal">/yr</span>
        </dd>
        <dd className={`mt-1 text-sm ${ink}`}>
          {usd(report.monthlySavings)}/mo · {share}% of today&apos;s bill
        </dd>
      </div>
    </dl>
  );
}

/** The three honest states. Lead capture (Day 4) plugs into the two buttons. */
function Verdict({ report, onCta }: { report: Report; onCta: (intent: LeadIntent) => void }) {
  if (report.verdict === "low") {
    return (
      <section aria-labelledby="verdict-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h3 id="verdict-heading" className="text-lg font-semibold text-slate-900">
          You&apos;re already spending well.
        </h3>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-700">
          {report.monthlySavings < 0.005
            ? "We couldn't find a cheaper setup that keeps your quality bar."
            : `The best we found is ${usd(report.monthlySavings)} a month (${pct(report.monthlySavings, report.currentMonthly)}%), which is probably not worth a migration.`}{" "}
          Model prices change often, though: new releases regularly undercut today&apos;s options.
        </p>
        <button
          type="button"
          onClick={() => onCta("price_alert")}
          className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          Tell me when prices drop
        </button>
      </section>
    );
  }

  const extra = report.meterlineExtraMonthly;
  const strong = report.verdict === "high";
  return (
    <section
      aria-labelledby="verdict-heading"
      className={`rounded-2xl p-5 sm:p-6 ${strong ? "bg-slate-900 text-white" : "border border-slate-200 bg-white shadow-sm"}`}
    >
      <h3 id="verdict-heading" className={`text-lg font-semibold ${strong ? "text-white" : "text-slate-900"}`}>
        {strong
          ? `Meterline could take another ${usd(extra * 12)} a year off.`
          : "Want the last 20% too?"}
      </h3>
      <p className={`mt-2 max-w-2xl text-sm leading-relaxed ${strong ? "text-slate-300" : "text-slate-700"}`}>
        Everything above you can do yourself. Meterline runs the same optimised workload on committed
        capacity at about {Math.round(METERLINE_DISCOUNT * 100)}% less ({usd(extra)} a month for you), and
        handles the routing and caching setup with your team.
      </p>
      <button
        type="button"
        onClick={() => onCta("meterline_call")}
        className={`mt-4 rounded-lg px-4 py-2 text-sm font-semibold ${
          strong ? "bg-emerald-400 text-slate-950 hover:bg-emerald-300" : "bg-slate-900 text-white hover:bg-slate-800"
        }`}
      >
        Talk to Meterline
      </button>
    </section>
  );
}

interface ResultsProps {
  report: Report;
  /** The exact inputs this report was calculated from; saved with the lead. */
  lines: WorkloadLine[];
  stale?: boolean;
}

export function Results({ report, lines, stale = false }: ResultsProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const [intent, setIntent] = useState<LeadIntent>(report.verdict === "low" ? "price_alert" : "save_report");

  function openLead(next: LeadIntent) {
    setIntent(next);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("save-report")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    emailRef.current?.focus({ preventScroll: true });
  }

  // Move focus to the results so keyboard and screen-reader users land on them.
  useEffect(() => {
    const el = headingRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    el.focus({ preventScroll: true });
  }, [report]);

  return (
    <section aria-labelledby="results-heading" className="scroll-mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="results-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight text-slate-900 outline-none sm:text-3xl"
        >
          Your results
        </h2>
        <button
          type="button"
          onClick={() => openLead("save_report")}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm transition hover:border-emerald-500 hover:text-emerald-800"
        >
          <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M3 4a2 2 0 00-2 2v.4l9 5.1 9-5.1V6a2 2 0 00-2-2H3zm16 4.7l-8.5 4.8a1 1 0 01-1 0L1 8.7V14a2 2 0 002 2h14a2 2 0 002-2V8.7z" /></svg>
          Email me this report
        </button>
      </div>
      {stale && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span aria-hidden="true">●</span>
          You changed the workload since this was calculated. Press <strong>Calculate my savings</strong> to update.
        </p>
      )}
      <div className={`space-y-6 transition-opacity duration-300 ${stale ? "opacity-50" : ""}`}>
      <Headline report={report} />
      <Verdict report={report} onCta={openLead} />
      <ShareBar report={report} lines={lines} />
      {report.monthlySavings >= 0.005 && <LeverChart report={report} />}
      <LineBreakdown lines={report.lines} />
      </div>
      <LeadCapture report={report} lines={lines} intent={intent} onIntentChange={setIntent} emailRef={emailRef} />
      <p className="text-xs leading-relaxed text-slate-500">
        Estimates use list prices and a 30-day month. Routing assumes a fixed share of easy requests per
        task type, and the Meterline discount is an assumed 20%. Every price and assumption is in the
        repository&apos;s PRICING_SOURCES.md.
      </p>
    </section>
  );
}
