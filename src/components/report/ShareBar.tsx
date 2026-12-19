"use client";

import { useState } from "react";
import type { WorkloadLine } from "@/lib/domain/types";
import type { Report } from "@/lib/engine/report";
import { usd } from "@/lib/format";
import { ShareButtons } from "./ShareButtons";

type State =
  | { kind: "idle" }
  | { kind: "creating" }
  | { kind: "ready"; url: string }
  | { kind: "error"; message: string };

/** Creates a public link for this report on demand. No email needed. */
export function ShareBar({ report, lines }: { report: Report; lines: WorkloadLine[] }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const text =
    report.verdict === "low"
      ? "Checked our LLM bill with TokenTrim: we're already spending well."
      : `TokenTrim found ${usd(report.monthlySavings)}/month in LLM savings for our workload.`;

  async function create() {
    setState({ kind: "creating" });
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workload: lines }),
        signal: AbortSignal.timeout(15_000),
      });
      const body = await res.json();
      setState(body.ok ? { kind: "ready", url: body.reportUrl } : { kind: "error", message: body.message });
    } catch {
      setState({ kind: "error", message: "We couldn't reach the server. Please try again." });
    }
  }

  return (
    <section aria-label="Share this report" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      {state.kind === "ready" ? (
        <div className="animate-rise space-y-3">
          <p className="text-sm font-medium text-slate-900">
            Your public link is ready. It shows the workload and savings, never your email or company.
          </p>
          <input
            readOnly
            value={state.url}
            aria-label="Public report link"
            onFocus={(e) => e.target.select()}
            className="block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800"
          />
          <ShareButtons url={state.url} text={text} />
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Share these results</p>
            <p className="text-sm text-slate-600">Get a public link for your CTO or team. No email needed.</p>
          </div>
          <button
            type="button"
            onClick={create}
            disabled={state.kind === "creating"}
            aria-busy={state.kind === "creating"}
            className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-wait disabled:opacity-70"
          >
            {state.kind === "creating" ? "Creating link…" : "Create share link"}
          </button>
          {state.kind === "error" && (
            <p role="alert" className="w-full rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-100">
              {state.message}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
