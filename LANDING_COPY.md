# Landing copy

This is the copy used on https://tokentrim-delta.vercel.app. Numbers in `{braces}` come from the model catalog, so the page stays accurate when prices are updated. At the time of writing that is 19 current models (25 priced, including legacy ones), from 6 providers, with prices checked on 17 Dec 2026.

## Hero

**Headline (8 words):**
> Find out what your LLM bill *should* be.

**Subheadline (25 words):**
> Describe your workload in plain English. TokenTrim prices it against {19} current models from {6} providers and shows which changes cut your bill, and why.

**Eyebrow above the headline:**
> Free · No sign-up · Prices checked {17 Dec 2026}

**Primary CTA:** `Estimate my savings →` (scrolls to the calculator)
**Secondary CTA:** `How it works`

**Hero card:** a live example estimate, calculated by the same engine the visitor will use: "Support bot on GPT-4.1 + nightly ticket tagging, $560/mo → $18.46/mo, −97%". It shows the product's output before asking for any input.

**Why this headline.** Visitors arrive with a bill that feels too high, not with a wish to "optimise". The word *should* turns the tool into a check of that bill, and leaves them with a question only the tool can answer. Ten words or fewer, and no jargon (no "tokens", "inference" or "FinOps").

## Social proof

There are no customers yet, so the page uses **verifiable facts instead of testimonials**. The stats row sits directly under the hero CTAs:

| Stat | Value |
|---|---|
| Models priced | {25} |
| Providers | {6} |
| Time to result | < 1 min |

The supporting trust line is drawn from the build:

> Every price links to the provider's official pricing page · Quality tiers are based on public benchmarks (Artificial Analysis, LMArena) · The maths is a deterministic engine with 72 automated tests, and the AI never calculates money · Open source on GitHub.

**Mocked block, for layout only.** This is what a quote block would look like once real users agree to be quoted. It is not on the live site, and it is not a real customer.

> **[MOCKED — not a real customer]** "We found $X a month in under a minute." — Name, Role, Company

A quote will only be shown when a real person has agreed to it in writing. Quotes from CUSTOMER_CONVERSATIONS.md would only be used with that permission.

## How it works (3 steps)

**Section title:** From a sentence to a costed plan in under a minute.
1. **Describe your workload.** Write it the way you'd explain it to a colleague, or fill in the form directly. The AI only reads your text into fields; it never does the maths.
2. **Check every value.** Anything the AI guessed or filled with a typical value is badged, so you can see and fix it before anything is calculated.
3. **Get a costed plan.** A deterministic engine prices every option against official list prices and shows each saving, the reason for it, and the trade-off.

## Savings levers

**Section title:** Four levers, applied in order, never double-counted.
- **Right-size the model.** Move each workload to the cheapest model whose benchmark tier meets your quality bar for that task.
- **Route easy requests.** Send the easiest share of traffic to a small model from the same provider.
- **Cache the repeated prompt.** Bill a long system prompt at the cache price, and only when it actually saves money.
- **Batch what can wait.** Overnight jobs at batch prices, about half the list price.
- *Then, optionally:* Meterline runs the optimised workload on committed capacity for about 20% less. It's always shown separately, after everything you can do yourself.

## FAQ

**Is my data stored?**
Only if you ask. The form is saved in your browser, not on our servers. If you use "Fill the form for me", your description goes to our server and to Google's Gemini API to be turned into fields, and we don't keep it. Google's free tier may use inputs to improve its products, so don't paste secrets, customer data or keys. A share link stores the workload and its results. Emailing yourself the report also stores your email and any optional details you add, in a separate table that public report pages never read. Your IP address is only kept in short-lived rate-limit counters.

**How accurate is this?**
It uses official list prices and the volumes you enter, with a 30-day month. Your real bill can differ because of negotiated discounts, retries or long-context surcharges. Every assumption is written down in the repository, and the report shows its working line by line.

**How do you decide a cheaper model is good enough?**
Each model has a quality tier per task (frontier, strong, basic), based on public benchmarks from Artificial Analysis and LMArena. We only suggest models whose tier meets the bar you chose. The tiers and evidence are in MODEL_TIERS.md. Always test a switch on your own hardest cases first.

**Is the AI doing the cost calculation?**
No. The AI only extracts fields from your text, and its output is validated in code. All prices and savings come from a deterministic engine with unit tests, so the same input always gives the same answer.

**Who is Meterline and why is it in my report?**
Meterline builds TokenTrim. It sells committed LLM capacity, which we assume is about 20% cheaper than list price. The report shows everything you can do yourself first, and Meterline's extra saving separately, so you can ignore it.

**Does it cost anything?**
No. TokenTrim is free and has no sign-up.

## Closing CTA

**Headline:** Your next invoice is already being written.
**Line:** It takes under a minute to see what it should say.
**Button:** `Estimate my savings →`

## Results page

- **Upsell, shown only when it's worth it:** "Meterline could take another $X a year off." Button: `Talk to Meterline`.
- **Share:** "Share these results. Get a public link for your CTO or team. No email needed." Button: `Create share link`.
- **Already efficient:** the page says so plainly instead of inventing savings. The share card reads "Spending well".
