"use client";

import { useState } from "react";
import type { WorkloadLine } from "@/lib/domain/types";
import { buildReport, type Report } from "@/lib/engine/report";
import { usd } from "@/lib/format";
import { WorkloadSection } from "./workload/WorkloadSection";

/**
 * Workload input + a first summary of the result.
 * The full results page (per-line breakdown, comparison, lever chart) replaces
 * the summary block below.
 */
export function Calculator() {
  const [report, setReport] = useState<Report | null>(null);

  return (
    <div className="space-y-8">
      <WorkloadSection onCalculate={(lines: WorkloadLine[]) => setReport(buildReport(lines))} />

      {report && (
        <section
          aria-labelledby="summary-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 id="summary-heading" className="text-lg font-semibold text-slate-900">
            Your estimate
          </h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Spend today</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {usd(report.currentMonthly)}
                <span className="text-sm text-slate-500">/mo</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Optimised</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {usd(report.optimisedMonthly)}
                <span className="text-sm text-slate-500">/mo</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Annual savings</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
                {usd(report.annualSavings)}
              </dd>
            </div>
          </dl>
          <ul className="mt-6 space-y-2 text-sm text-slate-700">
            {report.lines.map((l) => (
              <li key={l.lineId}>
                <strong>{l.label}:</strong> {l.reason}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
