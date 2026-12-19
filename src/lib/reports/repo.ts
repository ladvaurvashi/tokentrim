import { cacheLife } from "next/cache";
import { getDb } from "@/lib/db/supabase";
import type { ReportRepo } from "./create";
import { PUBLIC_REPORT_COLUMNS, isValidPublicId, toPublicReport, type PublicReport } from "./public";

/** Server-only. Inserts a report row with no contact details. */
export function createSupabaseReportRepo(db: NonNullable<ReturnType<typeof getDb>>): ReportRepo {
  return {
    async insertReport({ publicId, workload, results, pricesChecked }) {
      const { error } = await db
        .from("reports")
        .insert({ public_id: publicId, workload, results, prices_checked: pricesChecked });
      if (error) throw new Error(`report insert failed: ${error.message}`);
    },
  };
}

/**
 * Loads the public projection of one report. Reports never change after they're
 * saved, so the result is cached. Unknown ids are rejected before any query.
 */
export async function fetchPublicReport(publicId: string): Promise<PublicReport | null> {
  "use cache";
  cacheLife("days");
  if (!isValidPublicId(publicId)) return null;
  const db = getDb();
  if (!db) return null;
  const { data, error } = await db
    .from("reports")
    .select(PUBLIC_REPORT_COLUMNS)
    .eq("public_id", publicId)
    .maybeSingle();
  if (error) throw new Error(`report fetch failed: ${error.message}`);
  return data ? toPublicReport(data as Record<string, unknown>) : null;
}
