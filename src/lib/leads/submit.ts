import { createHash, randomBytes } from "node:crypto";
import { PRICES_CHECKED_ON } from "@/lib/domain/catalog";
import type { WorkloadLine } from "@/lib/domain/types";
import { buildReport, type Report } from "@/lib/engine/report";
import { rateLimit } from "@/lib/guard/limits";
import type { CounterStore } from "@/lib/guard/store";
import { renderReportEmail, type Mailer } from "./email";
import { LEAD_LIMITS, LeadRequestSchema, type LeadIntent, type SpendBand } from "./schema";

export interface SaveArgs {
  publicId: string;
  workload: WorkloadLine[];
  results: Report;
  pricesChecked: string;
  email: string;
  companyName: string | null;
  role: string | null;
  spendBand: SpendBand | null;
  intent: LeadIntent;
}

export interface LeadRepo {
  /** Stores the report and the lead in one transaction; returns the lead id. */
  saveReportWithLead(args: SaveArgs): Promise<string>;
  setEmailStatus(leadId: string, status: "sent" | "failed"): Promise<void>;
}

export interface LeadDeps {
  store: CounterStore;
  repo: LeadRepo | null;
  mailer: Mailer | null;
  siteUrl: string;
  newPublicId?: () => string;
  log?: (event: string, detail: Record<string, unknown>) => void;
}

export type LeadResult =
  | { ok: true; publicId: string; reportUrl: string; emailSent: boolean }
  | {
      ok: false;
      reason: "invalid" | "rate_limited" | "unavailable";
      message: string;
      fieldErrors?: Record<string, string>;
      retryAfterSeconds?: number;
    };

/** 16 URL-safe characters (96 random bits): unguessable, so links can't be enumerated. */
export const newPublicId = () => randomBytes(12).toString("base64url");

export const reportUrlFor = (siteUrl: string, publicId: string) =>
  `${siteUrl.replace(/\/+$/, "")}/report/${publicId}`;

/** Counter keys never contain the raw address. */
const emailKey = (email: string) => createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 32);

const UNAVAILABLE = "We couldn't save your report just now. Your results are still on this page; please try again in a minute.";

export async function submitLead(body: unknown, ip: string, deps: LeadDeps): Promise<LeadResult> {
  const log = deps.log ?? (() => {});
  try {
    // 1. Per-IP limit first, so even malformed spam is counted.
    const perIp = await rateLimit(deps.store, `lead:ip:${ip}`, LEAD_LIMITS.perIpPerHour, 3_600);
    if (!perIp.allowed) {
      return {
        ok: false,
        reason: "rate_limited",
        message: "Too many reports saved from your network. Please try again later.",
        retryAfterSeconds: perIp.retryAfterSeconds,
      };
    }

    // 2. Validate. Results are never accepted from the client: only the workload.
    const parsed = LeadRequestSchema.safeParse(body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? "form");
        fieldErrors[field] ??= issue.message;
      }
      return { ok: false, reason: "invalid", message: "Please check the highlighted fields.", fieldErrors };
    }
    const lead = parsed.data;

    // 3. Honeypot: pretend it worked so the bot learns nothing; store and send nothing.
    if (lead.website && lead.website.trim() !== "") {
      log("lead_honeypot", { ip });
      const publicId = (deps.newPublicId ?? newPublicId)();
      return { ok: true, publicId, reportUrl: reportUrlFor(deps.siteUrl, publicId), emailSent: true };
    }

    // 4. Per-address limit, so nobody can flood someone else's inbox.
    const perEmail = await rateLimit(deps.store, `lead:email:${emailKey(lead.email)}`, LEAD_LIMITS.perEmailPerDay, 86_400);
    if (!perEmail.allowed) {
      return {
        ok: false,
        reason: "rate_limited",
        message: "We've already sent a few reports to this address today. Please try again tomorrow.",
        retryAfterSeconds: perEmail.retryAfterSeconds,
      };
    }

    if (!deps.repo) {
      log("lead_store_unconfigured", {});
      return { ok: false, reason: "unavailable", message: UNAVAILABLE };
    }

    // 5. Recompute on the server and store report + lead together.
    const results = buildReport(lead.workload);
    const publicId = (deps.newPublicId ?? newPublicId)();
    const leadId = await deps.repo.saveReportWithLead({
      publicId,
      workload: lead.workload,
      results,
      pricesChecked: PRICES_CHECKED_ON,
      email: lead.email,
      companyName: lead.companyName,
      role: lead.role,
      spendBand: lead.spendBand,
      intent: lead.intent,
    });
    const reportUrl = reportUrlFor(deps.siteUrl, publicId);

    // 6. Send the email. A failed send keeps the lead and tells the user.
    let emailSent = false;
    if (deps.mailer) {
      try {
        await deps.mailer({ to: lead.email, ...renderReportEmail(results, reportUrl, lead.intent) });
        emailSent = true;
      } catch (error) {
        log("lead_email_failed", { message: error instanceof Error ? error.message.slice(0, 300) : String(error) });
      }
    } else {
      log("lead_email_unconfigured", {});
    }
    try {
      await deps.repo.setEmailStatus(leadId, emailSent ? "sent" : "failed");
    } catch (error) {
      log("lead_status_update_failed", { message: error instanceof Error ? error.message.slice(0, 300) : String(error) });
    }

    return { ok: true, publicId, reportUrl, emailSent };
  } catch (error) {
    // Store or database down: fail closed with a clear message.
    log("lead_failed", { message: error instanceof Error ? error.message.slice(0, 300) : String(error) });
    return { ok: false, reason: "unavailable", message: UNAVAILABLE };
  }
}
