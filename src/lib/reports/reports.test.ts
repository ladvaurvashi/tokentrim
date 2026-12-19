import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PublicReportView } from "@/components/report/PublicReportView";
import type { WorkloadLine } from "@/lib/domain/types";
import { buildReport } from "@/lib/engine/report";
import { MemoryCounterStore } from "@/lib/guard/store";
import { SHARE_LIMITS, createShareLink, type ReportRepo } from "./create";
import { PUBLIC_REPORT_COLUMNS, isValidPublicId, shareCopy, toPublicReport } from "./public";

const workload: WorkloadLine[] = [
  {
    id: "l1",
    label: "Support bot",
    modelId: "gpt-4.1",
    requestsPerMonth: 40_000,
    inputTokens: 3000,
    outputTokens: 300,
    taskType: "chat",
    quality: "good_enough",
    cachedPrefixShare: 0.6,
    batchShare: 0,
  },
];

/** A row as the database might return it, plus private fields that must never leak. */
const row = (over: Record<string, unknown> = {}) => ({
  public_id: "AbCdEfGhIjKlMnOp",
  workload,
  results: buildReport(workload),
  prices_checked: "2026-12-17",
  created_at: "2026-12-19T08:00:00Z",
  email: "cto@secret-company.example",
  company_name: "Secret Company Ltd",
  role: "CTO",
  ...over,
});

describe("public report projection", () => {
  it("never selects or returns contact details", () => {
    expect(PUBLIC_REPORT_COLUMNS).not.toMatch(/email|company|role|spend_band|lead/);
    const data = toPublicReport(row())!;
    expect(Object.keys(data).sort()).toEqual(["createdAt", "pricesChecked", "publicId", "recomputed", "report", "workload"]);
    const json = JSON.stringify(data);
    expect(json).not.toContain("secret-company");
    expect(json).not.toContain("Secret Company");
  });

  it("renders the public page without any private field, with the headline numbers", () => {
    const data = toPublicReport(row())!;
    const html = renderToStaticMarkup(createElement(PublicReportView, { data, url: "https://t.example/report/AbCdEfGhIjKlMnOp" }));
    expect(html).not.toContain("secret-company");
    expect(html).not.toContain("Secret Company");
    expect(html).toContain("Support bot");
    expect(html).toContain("GPT-4.1"); // the model
    expect(html).toContain("40K"); // the volume
    expect(html).toContain("a month in savings found");
  });

  it("uses the stored results, but recomputes if a model is no longer in the catalog", () => {
    expect(toPublicReport(row())!.recomputed).toBe(false);
    const stale = buildReport(workload);
    stale.lines[0].plan.targetModelId = "retired-model-1";
    const data = toPublicReport(row({ results: stale }))!;
    expect(data.recomputed).toBe(true);
    expect(data.report.lines[0].plan.targetModelId).not.toBe("retired-model-1");
  });

  it("rejects malformed rows and ids", () => {
    expect(toPublicReport(row({ workload: [{ nonsense: true }] }))).toBeNull();
    expect(isValidPublicId("AbCdEfGhIjKlMnOp")).toBe(true);
    for (const bad of ["", "short", "has space in it!!", "../../etc/passwd", "x".repeat(33)]) {
      expect(isValidPublicId(bad)).toBe(false);
    }
  });

  it("writes honest share copy for an already-efficient setup", () => {
    const efficient = buildReport([{ ...workload[0], modelId: "ministral-3-3b-25-12", taskType: "classification", quality: "cheapest", cachedPrefixShare: 0, inputTokens: 500, outputTokens: 20 }]);
    const copy = shareCopy(efficient);
    expect(copy.efficient).toBe(true);
    expect(copy.title).toMatch(/already efficient/i);
    expect(shareCopy(buildReport(workload)).title).toMatch(/savings found/);
  });
});

describe("share links", () => {
  function setup(repo: ReportRepo | null = null) {
    const inserted: Parameters<ReportRepo["insertReport"]>[0][] = [];
    const fake: ReportRepo = { insertReport: async (args) => void inserted.push(args) };
    return {
      inserted,
      deps: { store: new MemoryCounterStore(), repo: repo === null ? fake : repo, siteUrl: "https://t.example", newPublicId: () => "AbCdEfGhIjKlMnOp" },
    };
  }

  it("stores a server-computed report and returns its public URL", async () => {
    const { deps, inserted } = setup();
    const result = await createShareLink({ workload, results: { monthlySavings: 1e9 } }, "1.1.1.1", deps);
    expect(result).toEqual({ ok: true, publicId: "AbCdEfGhIjKlMnOp", reportUrl: "https://t.example/report/AbCdEfGhIjKlMnOp" });
    expect(inserted[0].results.monthlySavings).toBeCloseTo(buildReport(workload).monthlySavings, 6);
    expect(Object.keys(inserted[0]).sort()).toEqual(["pricesChecked", "publicId", "results", "workload"]);
  });

  it(`limits each IP to ${SHARE_LIMITS.perIpPerHour} links an hour and rejects bad input`, async () => {
    const { deps } = setup();
    expect(await createShareLink({ workload: [] }, "2.2.2.2", deps)).toMatchObject({ ok: false, reason: "invalid" });
    for (let i = 1; i < SHARE_LIMITS.perIpPerHour; i++) await createShareLink({ workload }, "2.2.2.2", deps);
    expect(await createShareLink({ workload }, "2.2.2.2", deps)).toMatchObject({ ok: false, reason: "rate_limited" });
  });

  it("fails closed when the database is down", async () => {
    const down: ReportRepo = { insertReport: async () => Promise.reject(new Error("db down")) };
    const { deps } = setup(down);
    expect(await createShareLink({ workload }, "3.3.3.3", deps)).toMatchObject({ ok: false, reason: "unavailable" });
  });
});
