# TokenTrim — LLM cost optimiser

[![CI](https://github.com/ladvaurvashi/tokentrim/actions/workflows/ci.yml/badge.svg)](https://github.com/ladvaurvashi/tokentrim/actions/workflows/ci.yml)

**Live:** https://tokentrim-delta.vercel.app

TokenTrim tells a team what its LLM bill *should* be. You describe your workloads in plain English, or fill in a short form. TokenTrim prices them against 25 current models from 6 providers and shows which changes cut the bill and why: a cheaper model that still meets your quality bar, routing, prompt caching and batch pricing. It is built for engineering leads and founders at startups that spend from a few hundred to a few tens of thousands of dollars a month on OpenAI, Anthropic or Gemini APIs. These teams know the bill is too high but don't have time to benchmark every model.

**Demo video:** [Watch the walkthrough on Loom](https://www.loom.com/share/6287cfc4c56d40f7a3848f27d9e749b6)

## Screenshots

| Landing page | Results |
|---|---|
| ![Landing page](docs/screenshots/landing.png) | ![Results with savings breakdown](docs/screenshots/results.png) |

| Shareable public report | Social preview image |
|---|---|
| ![Public report page](docs/screenshots/report-full.png) | ![Open Graph image](docs/screenshots/og-image.png) |

## What it does

1. **Workload input.** A form with up to 10 lines (model, requests per month, tokens in and out, task type, quality bar). Unfinished input is kept in `localStorage`.
2. **Plain-English intake.** Gemini (free tier) turns a description into form lines. Its JSON output is re-checked with Zod, and each field shows whether it was stated, inferred or defaulted. If the AI is off or over budget, the form still works.
3. **Deterministic cost engine.** It applies the levers in a fixed order: model downgrade → routing → caching → batch → Meterline discount. Each step is measured after the one before it, so the steps add up exactly to the total saving.
4. **Results page.** Spend today, spend after optimising, a waterfall chart of the levers, the reason for each line, and the three cheapest models that meet the quality bar.
5. **Lead capture.** Email is required; company, role and spend band are optional. Leads are stored in Supabase Postgres, separate from reports, and a transactional email with the report link is sent through Brevo. There is per-IP and per-email rate limiting, a honeypot field and a body size limit. LLM spend has a hard daily cap of $5 that reserves before each call and settles after it, using atomic counters in Postgres.
6. **Shareable report.** Each report gets its own public URL, `/report/<id>`. The page shows models, volumes and savings, never contact details. Each report also gets an Open Graph / X image built from its savings figure, and the metadata is rendered on the server.

## Run locally

Requirements: Node.js 24 and npm. The Supabase and Brevo accounts are optional and free.

```bash
git clone https://github.com/ladvaurvashi/tokentrim.git
cd tokentrim
npm ci
cp .env.example .env.local   # then fill in the values (see below)
npm run dev                  # http://localhost:3000
```

The app runs with an empty `.env.local`. Without keys, the AI intake is switched off and saving reports is disabled, but the form, the engine and the results page all work.

To set up the database, create a free Supabase project and run `supabase/migrations/20261217000000_init.sql` in its SQL editor. That creates the `reports`, `leads` and `counters` tables, with row-level security on and the two server-only functions.

Other commands:

```bash
npm test           # Vitest unit tests
npm run lint
npm run typecheck
npm run build      # production build
npm start          # serve the production build
```

> Scripts use webpack (`--webpack`) rather than Turbopack. On Windows with Smart App Control, Next.js's native compiler can be blocked, and webpack can fall back to the WASM compiler. Builds on Linux and Vercel are unaffected.

## Environment variables

All of these are server-side only. None use the `NEXT_PUBLIC_` prefix, so nothing reaches the browser.

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | for AI intake | Free key from Google AI Studio |
| `INTAKE_PROVIDER` | no | `gemini` (default) or `anthropic` |
| `ANTHROPIC_API_KEY` | only if provider is `anthropic` | Paid alternative |
| `INTAKE_MODEL` | no | Override the intake model (must be in the catalog) |
| `INTAKE_ENABLED` | no | `false` switches the AI intake off |
| `LLM_DAILY_BUDGET_USD` | no | Daily LLM cap, default 4, can never be above 5 |
| `SUPABASE_URL` | for saving and shared limits | Supabase project URL |
| `SUPABASE_SECRET_KEY` | for saving and shared limits | Supabase **secret** key (`sb_secret_…`) |
| `EMAIL_PROVIDER` | no | `brevo` (default) or `resend` |
| `EMAIL_FROM` | for email | Verified sender address |
| `BREVO_API_KEY` / `RESEND_API_KEY` | for email | Key for the chosen provider |
| `SITE_URL` | in production | Public URL used in emails, share links and OG tags |

## Deployment

The app is deployed on Vercel (Hobby plan).

1. Push the repo to GitHub, then in Vercel choose **Add New → Project** and import it. Vercel detects Next.js; keep the default build command (`npm run build`).
2. Add the environment variables above under **Settings → Environment Variables**. Leave out empty ones.
3. Deploy, then set `SITE_URL` to the production domain (no trailing slash) and redeploy so links and OG images use it.
4. Optionally, set **Settings → Functions → Region** close to the Supabase region.

From the CLI the same steps are `vercel link`, `vercel env add <NAME> production` and `vercel deploy --prod`.

Lighthouse (mobile, production, 19 Dec 2026):

| Page | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| `/` | 96 | 97 | 100 | 100 |
| `/report/[id]` | 88 | 100 | 100 | 90* |

\*Report pages are deliberately `noindex`, because they are shared links, not search landing pages.

## Decisions

**1. Next.js (App Router) instead of React + Vite.**
*Gained:* server routes in the same codebase, so API keys stay on the server without a separate backend. Server-rendered metadata and `next/og` images for every report URL, which link previews need: WhatsApp, LinkedIn and X don't run JavaScript. Partial prerendering, so the report page shell is static and only the data streams in.
*Sacrificed:* a heavier framework with fast-moving conventions, and harder local tooling. Its native compiler was blocked on the development machine, so the build had to switch to webpack. A Vite SPA would have been simpler to run, but would need a separate server for keys, rate limits and OG images.

**2. Supabase (Postgres) instead of Firebase.**
*Gained:* real SQL. Reports and leads live in separate tables with a foreign key. Saving a report and its lead is one transaction (`save_report_with_lead`). Rate limits and the spend cap use an atomic `INSERT … ON CONFLICT` counter that works across serverless instances. Row-level security is on, and only the server's secret key can call the functions.
*Sacrificed:* no realtime SDK convenience, a secret key that must be handled carefully on the server, and a free tier that pauses after a week of inactivity. Firestore would have needed transactions or Cloud Functions for the same atomic counters.

**3. Deterministic calculations instead of asking an LLM for the numbers.**
*Gained:* the same input always gives the same bill, so every figure can be unit-tested and traced to a price in `PRICING_SOURCES.md`. It costs nothing per report and can't hallucinate a price. The LLM only does what it is good at: turning messy text into structured fields, which are then validated.
*Sacrificed:* the price catalog and quality tiers must be maintained by hand. The engine also can't reason about unusual workloads it has no rule for. An LLM would give more flexible but unverifiable answers.

**4. `localStorage` for unfinished form state.**
*Gained:* no sign-up and no server write until the user chooses to save or share. That respects privacy, which matters for spend data, and keeps database writes for real intent. Refreshing the page doesn't lose work.
*Sacrificed:* no cross-device resume, and the state is lost if storage is cleared. If several users edited the same workload, accounts and server drafts would be needed.

**5. A sequential optimisation pipeline instead of independent lever estimates.**
*Gained:* each lever is measured on what is left after the previous one, so contributions never double-count, and the waterfall adds up exactly to the total saving. Estimating levers independently and adding them up would overstate savings. For example, caching saves less once a cheaper model is chosen.
*Sacrificed:* a lever's share depends on the order. Routing looks smaller because downgrading runs first. The fixed order has to be explained in the UI and the docs.

## Repository guide

- `src/lib/engine` — pricing pipeline and verdicts
- `src/lib/domain` — model catalog, quality tiers, schemas
- `src/lib/intake` — AI intake (prompt, providers, cost guard)
- `src/lib/guard` — rate limits and spend cap
- `src/lib/leads`, `src/lib/reports` — lead capture and shareable reports
- `supabase/migrations` — database schema
- Engineering docs: [ARCHITECTURE](ARCHITECTURE.md), [TESTS](TESTS.md), [PRICING_SOURCES](PRICING_SOURCES.md), [MODEL_TIERS](MODEL_TIERS.md), [PROMPTS](PROMPTS.md), [BUILD_LOG](BUILD_LOG.md)
- Business docs: [GTM](GTM.md), [UNIT_ECONOMICS](UNIT_ECONOMICS.md), [METRICS](METRICS.md), [LANDING_COPY](LANDING_COPY.md)
