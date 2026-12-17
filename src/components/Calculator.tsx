"use client";

import { useState } from "react";
import type { WorkloadLine } from "@/lib/domain/types";
import { buildReport, type Report } from "@/lib/engine/report";
import { Results } from "./report/Results";
import { isPristine, WorkloadSection } from "./workload/WorkloadSection";
import { useWorkloadForm } from "./workload/workloadStore";

const STEPS = ["Describe", "Review", "Results"] as const;

function Stepper({ step }: { step: 1 | 2 | 3 }) {
  return (
    <ol aria-label="Progress" className="flex items-center gap-2 text-sm sm:gap-3">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const state = n < step ? "done" : n === step ? "current" : "todo";
        return (
          <li key={label} className="flex items-center gap-2 sm:gap-3" aria-current={state === "current" ? "step" : undefined}>
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs font-semibold transition-colors ${
                state === "done"
                  ? "bg-emerald-600 text-white"
                  : state === "current"
                    ? "bg-ink text-white ring-4 ring-slate-200"
                    : "bg-white text-slate-500 ring-1 ring-slate-300"
              }`}
            >
              {state === "done" ? "✓" : n}
            </span>
            <span className={state === "todo" ? "text-slate-500" : "font-medium text-slate-900"}>
              {label}
              {state === "done" && <span className="sr-only"> (done)</span>}
            </span>
            {n < STEPS.length && <span className="h-px w-6 bg-slate-300 sm:w-12" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

/** Workload input, then the full results page once the user calculates. */
export function Calculator() {
  const [result, setResult] = useState<{ report: Report; lines: WorkloadLine[]; from: string } | null>(null);
  const { form } = useWorkloadForm();
  const snapshot = JSON.stringify(form.lines);
  const stale = result !== null && result.from !== snapshot;
  const step = result && !stale ? 3 : form.lines.some((l) => !isPristine(l)) ? 2 : 1;

  return (
    <div className="space-y-10">
      <Stepper step={step} />
      <WorkloadSection
        onCalculate={(lines: WorkloadLine[]) => setResult({ report: buildReport(lines), lines, from: snapshot })}
      />
      {result && <Results key={result.from} report={result.report} lines={result.lines} stale={stale} />}
    </div>
  );
}
