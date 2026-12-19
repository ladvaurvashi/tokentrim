import { getDb } from "@/lib/db/supabase";
import { getCounterStore } from "@/lib/guard/sharedStore";
import { SHARE_LIMITS, createShareLink } from "@/lib/reports/create";
import { createSupabaseReportRepo } from "@/lib/reports/repo";
import { clientIp, siteUrl } from "@/lib/site";

const STATUS = { invalid: 400, rate_limited: 429, unavailable: 503 } as const;

/** Create a public share link for a calculated report. No email needed. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > SHARE_LIMITS.maxBodyBytes) {
    return Response.json({ ok: false, reason: "invalid", message: "That request is too large." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, reason: "invalid", message: "That request wasn't valid." }, { status: 400 });
  }

  const db = getDb();
  const result = await createShareLink(body, clientIp(request), {
    store: getCounterStore(),
    repo: db ? createSupabaseReportRepo(db) : null,
    siteUrl: siteUrl(request),
    log: (event, detail) => console.error(JSON.stringify({ event, ...detail })),
  });

  if (result.ok) return Response.json(result, { status: 201 });
  const headers = result.retryAfterSeconds ? { "Retry-After": String(result.retryAfterSeconds) } : undefined;
  return Response.json(result, { status: STATUS[result.reason], headers });
}
