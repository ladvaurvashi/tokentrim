import { findModel } from "@/lib/domain/catalog";
import { WorkloadSchema } from "@/lib/domain/schema";
import type { WorkloadLine } from "@/lib/domain/types";
import { buildReport, type Report } from "@/lib/engine/report";
import { usd } from "@/lib/format";

/** Public ids are 16 URL-safe characters (see newPublicId); the DB allows 10–32. */
export const PUBLIC_ID_RE = /^[A-Za-z0-9_-]{10,32}$/;
export const isValidPublicId = (id: string) => PUBLIC_ID_RE.test(id);

/**
 * The only columns the public page may read. Contact details live in a separate
 * `leads` table that this code never queries, so they can't leak even by mistake.
 */
export const PUBLIC_REPORT_COLUMNS = "public_id, workload, results, prices_checked, created_at";

export interface PublicReport {
  publicId: string;
  createdAt: string;
  pricesChecked: string;
  workload: WorkloadLine[];
  report: Report;
  /** True when the stored result referenced a model we no longer price, so we recomputed. */
  recomputed: boolean;
}

function storedReportIsUsable(results: unknown, workload: WorkloadLine[]): results is Report {
  const r = results as Report | null;
  if (!r || typeof r !== "object" || !Array.isArray(r.lines) || r.lines.length !== workload.length) return false;
  if (![r.currentMonthly, r.optimisedMonthly, r.monthlySavings, r.annualSavings].every(Number.isFinite)) return false;
  return r.lines.every(
    (l) =>
      findModel(l.currentModelId) &&
      findModel(l.plan?.targetModelId) &&
      (l.plan.routerModelId === null || findModel(l.plan.routerModelId)) &&
      l.alternatives.every((a) => findModel(a.modelId)),
  );
}

/**
 * Builds the safe public projection from a `reports` row. It copies named fields
 * only, so anything else on the row (now or in future) never reaches the page.
 */
export function toPublicReport(row: Record<string, unknown>): PublicReport | null {
  const parsed = WorkloadSchema.safeParse(row.workload);
  if (!parsed.success || typeof row.public_id !== "string") return null;
  const workload = parsed.data;
  const usable = storedReportIsUsable(row.results, workload);
  return {
    publicId: row.public_id,
    createdAt: String(row.created_at ?? ""),
    pricesChecked: String(row.prices_checked ?? ""),
    workload,
    report: usable ? (row.results as Report) : buildReport(workload),
    recomputed: !usable,
  };
}

/** Headline copy shared by the page, its metadata and the OG image. Honest when savings are small. */
export function shareCopy(report: Report): { title: string; description: string; headline: string; efficient: boolean } {
  const efficient = report.verdict === "low";
  if (efficient) {
    return {
      efficient,
      headline: "Already efficient",
      title: "This LLM setup is already efficient · TokenTrim",
      description: `${usd(report.currentMonthly)}/month in LLM spend, and no cheaper setup that keeps the same quality bar. See the full breakdown.`,
    };
  }
  return {
    efficient,
    headline: `${usd(report.monthlySavings)}/month`,
    title: `${usd(report.monthlySavings)}/month in LLM savings found · TokenTrim`,
    description: `From ${usd(report.currentMonthly)} to ${usd(report.optimisedMonthly)} a month (${usd(report.annualSavings)} a year) with cheaper models, caching, batch and routing.`,
  };
}
