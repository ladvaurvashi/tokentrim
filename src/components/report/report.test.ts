import { describe, expect, it } from "vitest";
import type { WorkloadLine } from "@/lib/domain/types";
import { buildReport } from "@/lib/engine/report";
import { buildRows } from "./LeverChart";

const line = (over: Partial<WorkloadLine>): WorkloadLine => ({
  id: "l1",
  label: "Line",
  modelId: "gpt-4.1",
  requestsPerMonth: 40_000,
  inputTokens: 3000,
  outputTokens: 300,
  taskType: "chat",
  quality: "good_enough",
  cachedPrefixShare: 0.6,
  batchShare: 0,
  ...over,
});

describe("lever waterfall", () => {
  const report = buildReport([
    line({}),
    line({ id: "l2", requestsPerMonth: 200_000, inputTokens: 500, outputTokens: 15, taskType: "classification", quality: "cheapest", cachedPrefixShare: 0, batchShare: 1 }),
    line({ id: "l3", modelId: "claude-opus-5-5", requestsPerMonth: 30_000, inputTokens: 8000, outputTokens: 1000, taskType: "agentic", quality: "frontier", cachedPrefixShare: 0.5 }),
  ]);
  const rows = buildRows(report);

  it("each step starts where the previous one ended and lands on the optimised total", () => {
    let running = report.currentMonthly;
    for (const row of rows) {
      if (row.kind === "step") {
        expect(row.from).toBeCloseTo(running, 6);
        expect(row.saving).toBeGreaterThanOrEqual(0);
        running -= row.saving;
      } else if (row.label === "Optimised") {
        expect(running).toBeCloseTo(report.optimisedMonthly, 6);
      } else if (row.label === "With Meterline") {
        expect(running).toBeCloseTo(row.value, 6);
      }
    }
  });

  it("shows totals in order: today, optimised, with Meterline", () => {
    expect(rows.filter((r) => r.kind === "total").map((r) => r.label)).toEqual([
      "Spend today",
      "Optimised",
      "With Meterline",
    ]);
    expect(rows.filter((r) => r.kind === "step")).toHaveLength(5);
  });

  it("an already-efficient workload gets the low verdict and zero DIY saving", () => {
    const low = buildReport([
      line({ modelId: "ministral-3-3b-25-12", requestsPerMonth: 100_000, inputTokens: 500, outputTokens: 20, taskType: "classification", quality: "cheapest", cachedPrefixShare: 0 }),
    ]);
    expect(low.verdict).toBe("low");
    expect(low.monthlySavings).toBeCloseTo(0, 6);
  });
});
