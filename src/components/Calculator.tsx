"use client";

import { useState } from "react";
import type { WorkloadLine } from "@/lib/domain/types";
import { buildReport, type Report } from "@/lib/engine/report";
import { Results } from "./report/Results";
import { WorkloadSection } from "./workload/WorkloadSection";

/** Workload input, then the full results page once the user calculates. */
export function Calculator() {
  const [report, setReport] = useState<Report | null>(null);

  return (
    <div className="space-y-12">
      <WorkloadSection onCalculate={(lines: WorkloadLine[]) => setReport(buildReport(lines))} />
      {report && <Results report={report} />}
    </div>
  );
}
