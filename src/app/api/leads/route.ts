import { getDb } from "@/lib/db/supabase";
import { getCounterStore } from "@/lib/guard/sharedStore";
import { createMailer } from "@/lib/leads/email";
import { createSupabaseLeadRepo } from "@/lib/leads/repo";
import { LEAD_LIMITS } from "@/lib/leads/schema";
import { submitLead } from "@/lib/leads/submit";
import { clientIp, siteUrl } from "@/lib/site";

const mailer = createMailer(process.env);

const STATUS = { invalid: 400, rate_limited: 429, unavailable: 503 } as const;

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > LEAD_LIMITS.maxBodyBytes) {
    return Response.json({ ok: false, reason: "invalid", message: "That request is too large." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, reason: "invalid", message: "That request wasn't valid." }, { status: 400 });
  }

  const db = getDb();
  const result = await submitLead(body, clientIp(request), {
    store: getCounterStore(),
    repo: db ? createSupabaseLeadRepo(db) : null,
    mailer,
    siteUrl: siteUrl(request),
    log: (event, detail) => console.error(JSON.stringify({ event, ...detail })),
  });

  if (result.ok) return Response.json(result, { status: 201 });
  const headers = result.retryAfterSeconds ? { "Retry-After": String(result.retryAfterSeconds) } : undefined;
  return Response.json(result, { status: STATUS[result.reason], headers });
}
