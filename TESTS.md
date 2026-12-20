# Tests

72 automated tests in 6 files, written with Vitest. They run on every push and pull request in GitHub Actions (`.github/workflows/ci.yml`), together with lint and the type check.

## How to run

```bash
npm ci
npm test              # all tests once
npm run test:watch    # re-run on change
npx vitest run src/lib/engine   # one folder
npm run lint && npm run typecheck   # the other two CI steps
```

The tests need no API key, database or network. LLM calls, the database, the email provider and the counter store are passed in as fakes.

## Required coverage

| # | Requirement from the brief | Test (file → name) |
|---|---|---|
| 1 | Current cost calculation | `engine.test.ts` → "prices input and output tokens from the per-1M list price", "sums several workload lines" |
| 2 | Model downgrade savings | `engine.test.ts` → "only recommends models whose tier meets the requirement", "finds a cheaper frontier model when the user must stay frontier" |
| 3 | Prompt caching | `engine.test.ts` → "uses the provider's cache write and read prices", "does not cache a prefix shorter than the provider minimum", "skips caching when traffic is too sparse…" |
| 4 | Batch pricing | `engine.test.ts` → "moves only the deferrable share to batch prices", "never stacks batch with caching where the provider forbids it (Groq)", "leaves batch savings at zero for a provider with no batch API (DeepSeek)" |
| 5 | No double-counting | `engine.test.ts` → "lever contributions sum exactly to baseline minus final cost", "is smaller than adding up each lever measured alone against the baseline", "claims caching savings on the recommended model, not the replaced one" |
| 6 | Valid AI output accepted | `intake.test.ts` → "accepts valid output and marks inferred, defaulted and missing fields" |
| 7 | Invalid AI output rejected | `intake.test.ts` → "rejects output with the wrong shape", "rejects a model id that isn't in the catalog", "drops out-of-range numbers instead of trusting them" |
| 8 | LLM failure falls back to the form | `intake.test.ts` → "returns a typed failure, never throws, when the LLM call fails", "falls back when the model returns schema-invalid data or stops early", "works with the AI turned off" |

That's 20 cost-engine tests (at least 5 required), 5 double-counting tests (at least 1 required) and 7 output-validation tests (at least 2 required).

## Every test

### `src/lib/engine/engine.test.ts` — cost engine (20)
| Group | Test | What it proves |
|---|---|---|
| catalog | covers six providers with a flagship and a small model each | The catalog has the breadth the engine relies on |
| current monthly cost | prices input and output tokens from the per-1M list price | Baseline maths matches a hand calculation |
| | sums several workload lines | Multi-line workloads add up |
| model downgrade | only recommends models whose tier meets the requirement | Quality bar is never broken for savings |
| | finds a cheaper frontier model when the user must stay frontier | Savings still found at the strictest bar |
| | never recommends a legacy model | Retired models aren't suggested |
| prompt caching | uses the provider's cache write and read prices | Cache maths uses the cited rates |
| | does not cache a prefix shorter than the provider minimum | Respects minimum cacheable size |
| | skips caching when traffic is too sparse for the cache to stay warm | Doesn't claim caching that would expire |
| batch pricing | moves only the deferrable share to batch prices | Batch applies only to traffic that can wait |
| | never stacks batch with caching where the provider forbids it (Groq) | Provider rules are respected |
| | leaves batch savings at zero for a provider with no batch API (DeepSeek) | No invented discount |
| levers do not double-count | lever contributions sum exactly to baseline minus final cost | Waterfall adds up exactly |
| | claims caching savings on the recommended model, not the replaced one | Levers are sequential |
| | is smaller than adding up each lever measured alone against the baseline | Proves the overlap is removed |
| | applies the Meterline discount to the optimised bill only | Discount isn't applied twice |
| | never produces a negative lever contribution | No lever raises the bill |
| honest results | reports zero savings for an already-efficient line instead of inventing some | No fake savings |
| | applies the $50 and $1,000 verdict thresholds | Verdict boundaries |
| | offers at most three alternatives, cheapest first | Alternatives list is bounded and sorted |

### `src/lib/intake/intake.test.ts` — AI intake (21)
| Group | Test |
|---|---|
| LLM output validation | accepts valid output and marks inferred, defaulted and missing fields |
| | rejects output with the wrong shape |
| | rejects a model id that isn't in the catalog |
| | drops out-of-range numbers instead of trusting them |
| | reads a share given as a percentage and flags it for review |
| | drops an invented line with neither a model nor a volume |
| | reports no workload when the description had none |
| intake fallback | returns a typed failure, never throws, when the LLM call fails |
| | reports a timeout separately |
| | falls back when the model returns schema-invalid data or stops early |
| | works with the AI turned off |
| | rejects empty and over-long input before spending anything |
| | refuses to call the LLM once the daily budget is used up |
| | fails closed without calling the LLM when the budget store is down |
| | still returns the result if recording the real cost fails afterwards |
| intake provider config | defaults to Gemini's free tier and stays off without a key |
| | can be switched off, or switched to Claude |
| | refuses a model that doesn't belong to the chosen provider |
| spend cap | settles a reservation down to the real cost |
| | bounds a Gemini call well inside the daily cap |
| | prices intake calls from the catalog and bounds the worst case |

### `src/lib/leads/leads.test.ts` — lead capture and email (15)
| Group | Test |
|---|---|
| lead capture | stores the report and lead, sends the email with the report link |
| | recomputes results on the server and ignores any results the client sends |
| | rejects a bad email with a field error, and stores nothing |
| | rejects oversized optional fields and unknown spend bands |
| | treats empty optional fields as null |
| | honeypot: reports success to the bot but stores and sends nothing |
| | limits each IP to 10 submissions an hour |
| | limits each address to 3 emails a day, whatever the IP or letter case |
| | keeps the lead and says so when the email fails to send |
| | fails closed when the database is missing or the counter store is down |
| report email | shows the figures and escapes the link |
| | is off unless a provider key and sender are configured |
| shared counter store and site URL | SupabaseCounterStore calls counter_add and throws on errors (callers fail closed) |
| | never builds email links from the Host header in production |
| | pre-selects the spend band from the calculated bill |

### `src/lib/reports/reports.test.ts` — shareable reports (8)
| Group | Test |
|---|---|
| public report projection | never selects or returns contact details |
| | renders the public page without any private field, with the headline numbers |
| | uses the stored results, but recomputes if a model is no longer in the catalog |
| | rejects malformed rows and ids |
| | writes honest share copy for an already-efficient setup |
| share links | stores a server-computed report and returns its public URL |
| | limits each IP to 20 links an hour and rejects bad input |
| | fails closed when the database is down |

### `src/lib/workload/workload.test.ts` — form state and rate limit (5)
| Group | Test |
|---|---|
| form persistence | restores exactly what was saved |
| | ignores corrupt, old-version or tampered state instead of crashing |
| draft validation | only lets a complete workload through to the engine |
| | rejects an empty workload |
| rate limit | allows the limit within a window and resets in the next one |

### `src/components/report/report.test.ts` — results chart (3)
| Group | Test |
|---|---|
| lever waterfall | each step starts where the previous one ended and lands on the optimised total |
| | shows totals in order: today, optimised, with Meterline |
| | an already-efficient workload gets the low verdict and zero DIY saving |

## Not automated

These are checked by hand on the deployed site instead:
- the real Gemini call;
- real email delivery;
- link previews on WhatsApp, LinkedIn and X;
- Lighthouse scores.

The README records the Lighthouse results.
