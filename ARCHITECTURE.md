# Architecture

TokenTrim is one Next.js 16 app deployed on Vercel. The browser handles input and display. Server route handlers hold every secret and every limit. Supabase Postgres stores reports, leads and shared counters. The only LLM in the system reads text into form fields; all money is computed by plain TypeScript.

## Architecture diagram

```mermaid
flowchart TB
  subgraph Client["Browser"]
    direction LR
    F["Workload form<br/>(localStorage)"]
    AI["Plain-English box"]
    EN["Cost engine<br/>(pure TypeScript)"]
    RP["Results page<br/>waterfall chart, top 3 models"]
    F --> EN --> RP
    AI -. fills .-> F
  end

  subgraph Server["Next.js on Vercel (server only, holds all secrets)"]
    direction LR
    API1["POST /api/intake"]
    API2["POST /api/reports"]
    API3["POST /api/leads"]
    PUB["/report/[id] page<br/>+ OG image"]
    G1["Guards<br/>rate limits · size limits · $5/day cap"]
    EN2["Same cost engine<br/>(recomputes, never trusts the client)"]
    API1 --> G1
    API2 --> G1
    API3 --> G1
    API2 --> EN2
    API3 --> EN2
  end

  subgraph External["External services"]
    direction LR
    GEM["Gemini API<br/>3.5 Flash-Lite"]
    subgraph SB["Supabase Postgres (RLS on)"]
      T1[("reports")]
      T2[("leads")]
      T3[("counters")]
    end
    BR["Brevo email"]
  end

  AI -->|text| API1
  API1 -->|JSON schema| GEM
  API1 -->|Zod-validated lines| F
  RP -->|workload| API2
  RP -->|workload + email| API3
  G1 --> T3
  API2 --> T1
  API3 -->|one transaction| T1
  API3 --> T2
  API3 -->|report link| BR
  PUB -->|public columns only| T1
  SOC["WhatsApp · LinkedIn · X"] -->|link preview| PUB
```

**How to read it:** the browser never talks to Gemini, Supabase or Brevo directly. Every call goes through a server route, which checks the limits first. Contact details live only in `leads`, and the public report page never reads that table.

```
src/lib/domain    catalog (25 models, 6 providers), quality tiers, Zod schemas
src/lib/engine    pure pricing pipeline, no I/O
src/lib/intake    prompt, Gemini/Claude providers, output validation, cost bound
src/lib/guard     rate limits, spend cap, counter stores (memory / Supabase)
src/lib/leads     lead validation, repo, transactional email
src/lib/reports   share links, public projection, OG image
src/app/api/*     thin route handlers that wire the above together
```

The libraries take their dependencies (store, repo, mailer, LLM call) as arguments. That way the 72 unit tests run without a network, a database or a key.

## Data flow: from a sentence to a shared report

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant B as Browser
  participant I as /api/intake
  participant C as counters (Postgres)
  participant G as Gemini
  participant R as /api/reports or /api/leads
  participant DB as reports + leads
  participant M as Brevo
  participant P as /report/[id]

  U->>B: Describes workload in plain English
  B->>I: POST {description}
  I->>C: Check IP limits, reserve worst-case cost
  alt Limit hit or budget used up
    I-->>B: Typed reason, so the user fills the form manually
  else Allowed
    I->>G: Prompt + JSON schema (20s timeout)
    G-->>I: JSON lines
    I->>I: Zod validation, drop invented lines
    I->>C: Settle the reservation to the real cost
    I-->>B: Lines with stated / inferred / defaulted badges
  end
  U->>B: Reviews and edits the lines
  B->>B: Cost engine runs, results page shown
  U->>B: Clicks share, or enters email
  B->>R: POST workload (+ email)
  R->>R: Recompute the report on the server
  R->>DB: Save report (and lead, in one transaction)
  opt Lead
    R->>M: Send email with the report link
  end
  R-->>B: Public link SITE_URL/report/id
  U->>P: Opens or shares the link
  P->>DB: Read public columns only
  P-->>U: Report page + Open Graph image
```

1. **Input.** The user types a description, or fills the form directly. Form state is kept in `localStorage` (versioned and validated when read back), so nothing reaches the server yet.
2. **Intake** (`POST /api/intake`). The route checks, in order:
   - the body size and the 2,000-character limit;
   - the per-IP limits (5 a minute, 30 a day);
   - the daily spend cap, which reserves the worst-case cost of the call first.

   Then it calls Gemini with a JSON response schema, a 20-second timeout and one retry on a 5xx error.
3. **Validation.** The model's JSON is parsed again with Zod. Model ids must exist in the catalog. Numbers outside the limits are dropped, not trusted, and lines with no model and no volume are dropped as invented. Each field is marked *stated*, *inferred* or *defaulted*, and the form shows that as a badge.
   - Any failure (timeout, bad JSON, budget used up, AI switched off) returns a typed reason, and the user simply completes the form.
   - After the call, the reservation is settled down to the real cost.
4. **Engine.** `buildReport(lines)` prices every line at list price, then applies the levers in a fixed order (below). It's a pure function, so the browser and the server always produce the same numbers.
5. **Share** (`POST /api/reports`). The server ignores any figures sent by the client. It recomputes the report from the workload, stores it under a random 16-character id (`randomBytes(12)`, base64url) and returns `SITE_URL/report/<id>`.
6. **Lead** (`POST /api/leads`). The same recomputation happens, then `save_report_with_lead()` inserts the report and the lead in one transaction. The email is sent afterwards and its result is recorded in `email_status`. If the email fails, the lead is still kept and the user is told.
7. **Public page** (`/report/[id]`). The page selects only `public_id, workload, results, prices_checked, created_at` and copies named fields into a `PublicReport`. It never queries `leads`, and a test renders the page to check that no contact detail can appear.
   - Title, description, Open Graph and X tags are rendered on the server, so link previews work without JavaScript.
   - `opengraph-image` draws the savings figure with `next/og`.

## Why this stack

- **Next.js App Router.** API routes, server-rendered metadata, OG image generation and partial prerendering in one codebase. Secrets never need a separate backend. (Trade-offs are in the README's Decisions section.)
- **Supabase Postgres.** It gives atomic counters through `INSERT … ON CONFLICT`, transactions, foreign keys and row-level security. RLS is on for all three tables, `anon` and `authenticated` have no grants, and the two functions are `security definer` and callable only by `service_role`.
- **Gemini 3.5 Flash-Lite (free tier).** It's quick enough for a form (about 2 seconds in testing), supports a JSON response schema, and costs nothing. Claude is a drop-in alternative (`INTAKE_PROVIDER=anthropic`).
- **Brevo.** The free tier sends to any address from one verified sender. Resend's free tier only delivers to the account owner without a custom domain.
- **Vercel.** Zero-config Next.js hosting, a CDN for the OG images, and a free Hobby plan.

## Bounding LLM cost and latency

| Control | Value | Where |
|---|---|---|
| Max input | 2,000 characters | `INTAKE_LIMITS.maxChars` |
| Max output | 4,000 tokens | `INTAKE_MAX_OUTPUT_TOKENS` |
| Timeout | 20 s, one retry on 5xx | `INTAKE_TIMEOUT_MS` |
| Per IP | 5 a minute, 30 a day | `INTAKE_LIMITS` |
| Daily cap | $4 by default; the env var can lower it, never above $5 | `dailyCapUsd()` |

- **The cap is enforced before the call.** `SpendCap.reserve()` adds the call's worst case to a per-UTC-day counter in micro-dollars. The worst case assumes every input token is billed at the dearest input rate and the full output budget is used.
  - For Flash-Lite that is **$0.0123 per call**, so even in the worst case the $4 cap allows about 325 calls a day.
  - If the reservation would pass the cap, it is undone and the call is never made.
  - After the call, `settle()` replaces the reservation with the cost from the API's reported usage.
- **List price is counted even on the free tier.** That keeps the cap real if the key moves to a paid tier.
- **The counter lives in Postgres, not memory.** Serverless instances share it, so the cap holds across instances.
- **It fails closed.** If the counter store errors, the AI intake turns off. The manual form never depends on the LLM.

## The engine's fixed assumptions

All of these live in [`src/lib/engine/assumptions.ts`](src/lib/engine/assumptions.ts).

**Lever order: downgrade → routing → caching → batch → Meterline.** Each lever is priced on what the previous one left. As a result, the contributions sum exactly to *baseline − final*, and a test checks that the sum is lower than measuring each lever alone. For example, caching is priced on the cheaper model's cache rates, not the original model's.
  - **Downgrade** picks the cheapest model whose tier for that task meets the quality bar. Accepted tiers:
    - *frontier* accepts frontier only;
    - *good enough* accepts frontier or strong;
    - *cheapest* accepts any tier.
  - **Routing** sends an "easy" share of traffic to the provider's small model:
    - shares: chat 30%, RAG 30%, summarisation 20%, codegen 20%, agentic 10%, classification 0%;
    - RouteLLM (arXiv:2406.18665) reports more than half of traffic routed at about 95% quality on benchmarks, so these shares are deliberately lower;
    - classification is 0% because the whole line is already eligible for a downgrade.
  - **Caching** is applied only above the provider's minimum prefix size, and only when traffic is dense enough to keep the cache warm. Cache writes are counted per TTL window over a 30-day month, and caching is skipped wherever it would cost more.
  - **Batch** is applied only to the share of traffic the user marked as able to wait. It's never stacked with caching where the provider doesn't publish a stacked price, and is zero for providers with no batch API.
  - **Meterline** takes 20% off the optimised bill. This is an assumption from the brief, not a real offer, and it's shown separately so users can ignore it.

**Verdicts.**
- **high**: more than $1,000 a month of do-it-yourself savings;
- **low**: less than $50, or less than 5% of current spend;
- **medium**: otherwise.

A low result says "already efficient" rather than inventing savings.

## Abuse limits

| Endpoint | Limits | Why |
|---|---|---|
| `/api/intake` | 5/min and 30/day per IP; 2,000 chars | The brief suggests 5/min. The daily limit stops a single IP from using up the shared cap. |
| `/api/leads` | 10/hour per IP; 3/day per email (keyed by SHA-256 of the lower-cased address); 32 KB body; honeypot | Stops the form being used to email-bomb someone else's inbox. |
| `/api/reports` | 20/hour per IP; 32 KB body | Share links are cheap but write rows. |

The site URL comes from `SITE_URL` and never from the `Host` header, so a forged header can't plant links in emails.

## What I'd change for 10,000 reports a day

10,000 reports a day averages 0.12 a second. Peaks might be 10–20 times that, which is still small for the web tier. What breaks first is the third-party quotas and the shared state.

1. **The LLM budget is the first wall.**
   - A typical intake call is about 1,700 input and 500 output tokens, which is roughly $0.0018 at list price.
   - If half of users use the AI, that's about $9 a day, which is over the $5 cap.
   - Options, in order:
     - **cache the static system prompt** (Gemini context caching bills cached input at about 10%);
     - **move to a paid tier with a budget agreed with the business**;
     - **hash and cache intake results** for identical descriptions;
     - keep the hard cap, but alert at 80% of it rather than silently turning the AI off.
2. **Counters.** Every rate-limit check is a Postgres write.
   - A full flow can take up to 7 counter writes: 2 for the intake limits, a spend reserve and settle, 1 for sharing and 2 for the lead. That's up to about 70,000 small upserts a day, all competing for the same daily spend row.
   - I'd move counters to Redis (e.g. Upstash) with `INCR` and `EXPIRE`, and replace the 1-in-100 cleanup with native TTLs.
   - The spend cap must stay atomic there too.
3. **Email.** Brevo's free tier allows 300 a day. I'd move sending to a **queue** (e.g. Vercel Queues or a Postgres `email_status='pending'` table polled by a cron worker), with retries and backoff. The request would return immediately and `email_status` would record each attempt.
4. **Database.**
   - About 3.6M report rows a year is fine for Postgres, but I'd:
     - make `public_id` the only lookup path (it already has a unique index);
     - partition or archive reports older than 12 months;
     - store `results` as JSONB, as now, rather than normalising them.
   - Leads are already indexed on `(lower(email), created_at)` and `report_id`.
   - I'd also add connection pooling (Supavisor) for serverless bursts.
5. **Caching reads.** Report pages are already cached per id (`"use cache"`, `cacheLife("days")`) and the OG images are served from the CDN. Because a report never changes after it is created, these caches can live for a long time. A viral share link therefore costs one database read, not thousands.
6. **Horizontal scaling.** The handlers are stateless and the engine is pure, so Vercel scales instances automatically. The design doesn't depend on any single instance.
7. **Observability.**
   - Handlers already log structured JSON events (`intake_rejected`, `rate_limit_unavailable`, lead/email failures).
   - At this scale I'd ship those logs to a log store and alert on:
     - intake error rate;
     - p95 latency;
     - spend against the cap;
     - the share of `email_status='failed'`;
     - 429 rates.
   - I'd also track the funnel events in METRICS.md.
8. **Background work.**
   - Pre-render OG images when a report is created instead of on the first crawl.
   - Run the weekly price check against provider pages as a cron job that opens a PR, rather than updating prices by hand.
