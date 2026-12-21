# Build log

## Day 1 — 2026-12-17

**Hours worked:** 8 hours

**Shipped today:**

- Set up the Next.js 16 application with TypeScript and Tailwind CSS and named the project TokenTrim.
- Researched pricing from the official pricing pages of six providers: OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq. Created a typed model catalog and documented the sources in `PRICING_SOURCES.md`.
- Built the deterministic cost engine using a fixed optimization order: downgrade → routing → caching → batch → Meterline's 20% committed-capacity discount.
- Added 20 initial Vitest tests covering cost calculations, edge cases, and prevention of double-counting savings.
- Started `MODEL_TIERS.md` using model comparison and leaderboard references.
- Added GitHub Actions CI for linting, type-checking, and tests.
- Built the multi-line workload form with localStorage persistence and validation when saved data is loaded.
- Implemented plain-English workload intake using a server-side AI endpoint, structured output, and Zod validation. Added indicators for inferred, typical, and missing values so users can review extracted information before calculating.
- Added intake protection: per-IP rate limits, a 2,000-character input limit, and a daily AI spending cap with a maximum of $5.
- Implemented fallback to the manual form when AI requests fail.
- Built the results page with monthly cost, savings breakdown, a waterfall chart, top-three model alternatives, and different outcomes depending on the amount of savings.
- Redesigned the landing page with a live example estimate, calculator steps, sample prompts, FAQs, and responsive sections.
- Implemented lead capture using Postgres/Supabase and email delivery through Brevo or Resend. Added server-side validation, abuse protection, and separation between private lead information and public reports.

**Learned:**

I learned that caching and batch pricing cannot be treated as universal discounts. Different providers have different rules, and combining savings without checking eligibility can produce misleading results. I also found that caching can sometimes increase costs when cache writes are more expensive than the savings from cache reads. The engine therefore needs to calculate whether a lever is actually beneficial before applying it.

**Stuck on:**

Windows Smart App Control blocked Vitest's native bundler binaries. The initial WASM fallback also had Windows path-resolution problems. I resolved this by moving to Vitest 3 with esbuild and using the official Rollup WASM build.

The AI integration also needed changes. My initial approach used Claude through Anthropic's API, but I discovered that my Claude subscription did not include API access. I switched to Gemini. Gemini 3.8 Flash was too slow on the free tier, sometimes taking 60–140 seconds, so I moved to Flash-Lite. Later, Gemini returned 503 high-demand errors. The manual fallback helped keep the main calculator usable even when the AI service was unavailable.

**Tomorrow:**

Set up and verify the database and email configuration, complete the public report page and social-sharing preview, and deploy the application. Continue reaching out to potential users for customer conversations.

---

## Day 2 — 2026-12-18

**Hours worked:** 0 hours

**Shipped today:** No development work was recorded today. I took a break from implementation rather than adding work that I could not verify.

**Learned:**

I realised that a six-day project needs realistic planning. Completing a large number of features in one day is not enough if there is insufficient time to test and verify them.

**Stuck on:**

No active development or debugging was recorded today.

**Tomorrow:**

Resume development with the public report functionality, deployment, and verification of the complete user journey.

---

## Day 3 — 2026-12-19

**Hours worked:** [Enter actual hours]

**Shipped today:**

- Implemented shareable reports at `/report/[id]`. Each report receives an unguessable public URL.
- Created a public report projection that displays models, workload volumes, monthly costs, savings, and recommendation explanations without exposing email addresses or company details.
- Added a test to verify that private contact information never appears on the public report page.
- Added a share-link creation flow with copy, LinkedIn, X, and WhatsApp sharing options.
- Generated dynamic Open Graph and Twitter preview images using the report's savings information.
- Added appropriate metadata and `noindex` handling for public reports.
- Increased the automated test count to 72.
- Deployed TokenTrim to Vercel and tested the live application, including AI intake, database persistence, shareable reports, and social preview metadata.
- Rewrote the README with screenshots, setup instructions, environment variables, deployment details, and important technical decisions.
- Fixed GitHub CI. The type-checking process needed Next.js route types to be generated before TypeScript validation, so I added `next typegen` to the workflow.
- Checked the production site using Lighthouse on mobile. The home page scored 96/97/100/100, and the report page scored 88/100/100/90.

**Learned:**

Deployment exposed problems that were not visible during local development. I learned that bundlers can handle dependencies differently and that environment configuration must be checked carefully. A successful local build does not guarantee a successful production deployment.

**Stuck on:**

Windows Smart App Control started blocking the Next.js native compiler. I moved development and production builds to webpack after resolving the compiler fallback issue.

This also exposed two integration problems: Tailwind was configured with a Turbopack-specific loader, which caused the page to lose its styling under webpack, and the Gemini SDK needed to be handled differently during bundling. I fixed these using the standard PostCSS configuration and Next.js `serverExternalPackages`.

I also initially used the wrong Supabase key, which caused database requests to fail. I corrected the environment configuration and verified the server-side database access.

**Tomorrow:**

Complete the remaining engineering and business documentation, improve the landing-page messaging, verify the lead email flow, and continue customer discovery.

---

## Day 4 — 2026-12-20

**Hours worked:** [Enter actual hours]

**Shipped today:**

- Wrote `ARCHITECTURE.md`, including the system diagram, application data flow, stack decisions, LLM cost controls, and an approach for handling 10,000 reports per day.
- Completed `TESTS.md`, documenting the automated tests, coverage areas, and instructions for running them.
- Wrote `LANDING_COPY.md` with the product headline, subheadline, call to action, FAQs, and social-proof placeholders.
- Created `METRICS.md` and defined actionable reports per week as the North Star metric rather than relying on DAU alone.
- Wrote `GTM.md`, outlining the target audience, acquisition channels, first-user strategy, and initial success metrics.
- Wrote `UNIT_ECONOMICS.md`, including assumptions about the report-to-call-to-customer funnel, acquisition costs, and the path towards the $1M ARR scenario.
- Improved the landing-page FAQ to answer questions about data storage and estimate accuracy more clearly.
- Shortened the hero subheadline to make the product's value proposition easier to understand.
- Conducted two customer conversations with Manas and Gaurav to understand their AI usage, purchasing decisions, and concerns around model costs.

**Learned:**

Working backwards from the $1M ARR scenario made me realise that getting users to generate reports is only one part of the business. The more important question is how many of those users become interested enough to book a conversation with Meterline and eventually become paying customers.

The customer conversations also reminded me that reducing API costs is not always the user's only priority. Trust, quality, and the effort involved in changing models can influence purchasing decisions.

**Stuck on:**

The biggest challenge was connecting the technical product to a realistic business model. Estimating traffic and potential savings was relatively straightforward, but making reasonable assumptions about conversion rates, customer acquisition costs, and contract value required more careful thought.

I also had to make the landing-page messaging more precise so that the product did not promise savings to users whose workloads were already efficiently configured.

**Tomorrow:**

Consolidate the customer conversation notes, verify live email delivery, connect GitHub to Vercel for automatic deployments, and complete the remaining documentation and final project checks.

---

## Day 5 — 2026-12-21

**Hours worked:** [Enter actual hours]

**Shipped today:**

- Consolidated and polished the `CUSTOMER_CONVERSATIONS.md` documentation using the customer research notes collected so far.
- Tested email delivery through the deployed application and verified that the report email flow was working.
- Connected the GitHub repository to Vercel so that new pushes automatically trigger deployments.
- Reviewed the complete user journey again, from entering a workload to generating an optimization report and sharing it.
- Reviewed the landing page, report presentation, and lead-capture flow for consistency.
- Continued organizing the project documentation so that the repository explains both the technical implementation and the business reasoning behind TokenTrim.

**Learned:**

I learned that deployment should not be treated as the final step of development. Once the application is live, configuration, email delivery, public data exposure, and the actual user experience all need to be checked in the production environment.

I also understood the importance of keeping the business documentation consistent with the product's actual capabilities. The product should communicate realistic savings rather than promising that every user will benefit equally.

**Stuck on:**

The remaining challenge was final verification and making sure the documentation matched the implemented product. With the core application already deployed, I needed to focus on checking the complete experience rather than adding features simply to increase the feature count.

**Tomorrow:**

[Enter your plan for Day 6]
