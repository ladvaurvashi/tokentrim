import { z } from "zod";
import { PRICES_CHECKED_ON } from "@/lib/domain/catalog";
import { WorkloadSchema } from "@/lib/domain/schema";
import type { WorkloadLine } from "@/lib/domain/types";
import { buildReport, type Report } from "@/lib/engine/report";
import { rateLimit } from "@/lib/guard/limits";
import type { CounterStore } from "@/lib/guard/store";
import { newPublicId, reportUrlFor } from "@/lib/leads/submit";

/** Share links need no email, so they get their own (more generous) limit. */
export const SHARE_LIMITS = { perIpPerHour: 20, maxBodyBytes: 32_000 } as const;

export interface ReportRepo {
  insertReport(args: { publicId: string; workload: WorkloadLine[]; results: Report; pricesChecked: string }): Promise<void>;
}

export interface ShareDeps {
  store: CounterStore;
  repo: ReportRepo | null;
  siteUrl: string;
  newPublicId?: () => string;
  log?: (event: string, detail: Record<string, unknown>) => void;
}

export type ShareResult =
  | { ok: true; publicId: string; reportUrl: string }
  | { ok: false; reason: "invalid" | "rate_limited" | "unavailable"; message: string; retryAfterSeconds?: number };

const BodySchema = z.object({ workload: WorkloadSchema });

/** Save a report (no contact details) and return its public link. */
export async function createShareLink(body: unknown, ip: string, deps: ShareDeps): Promise<ShareResult> {
  const log = deps.log ?? (() => {});
  try {
    const limit = await rateLimit(deps.store, `share:ip:${ip}`, SHARE_LIMITS.perIpPerHour, 3_600);
    if (!limit.allowed) {
      return {
        ok: false,
        reason: "rate_limited",
        message: "Too many share links from your network. Please try again later.",
        retryAfterSeconds: limit.retryAfterSeconds,
      };
    }
    const parsed = BodySchema.safeParse(body);
    if (!parsed.success) return { ok: false, reason: "invalid", message: "That workload isn't valid. Recalculate and try again." };
    if (!deps.repo) return { ok: false, reason: "unavailable", message: "Sharing isn't available right now. Please try again later." };

    const publicId = (deps.newPublicId ?? newPublicId)();
    await deps.repo.insertReport({
      publicId,
      workload: parsed.data.workload,
      results: buildReport(parsed.data.workload), // never trust results sent by the client
      pricesChecked: PRICES_CHECKED_ON,
    });
    return { ok: true, publicId, reportUrl: reportUrlFor(deps.siteUrl, publicId) };
  } catch (error) {
    log("share_failed", { message: error instanceof Error ? error.message.slice(0, 300) : String(error) });
    return { ok: false, reason: "unavailable", message: "Sharing isn't available right now. Please try again later." };
  }
}
