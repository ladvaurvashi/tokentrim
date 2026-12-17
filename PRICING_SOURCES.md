# Pricing sources

Every price used by the cost engine (`src/lib/domain/catalog.ts`), with the official page it came from and the date it was checked. All prices are USD per 1M tokens, standard (pay-as-you-go) tier, unless stated otherwise.

**Rules the engine follows**

- Only prices shown on an official provider page are used. Blog posts and third-party tables are never used.
- When a page does not show a number (for example, a minimum cache length), the engine uses a conservative assumption, and it is marked **Assumption** below.
- Batch and caching are only stacked when the provider shows a stacked price. Otherwise the engine picks whichever of the two is cheaper for the deferrable requests. It never applies both.

## OpenAI

Source: https://developers.openai.com/api/docs/pricing (redirect target of https://platform.openai.com/docs/pricing)

- gpt-6.3-astra: input $8.00 / cached input $0.40 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- gpt-6.1-terra: input $1.00 / cached input $0.05 / output $5.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- gpt-6-luna: input $0.10 / cached input $0.01 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- gpt-5.6-sol (accepted as a current model, not recommended): input $5.00 / cached input $0.50 / output $30.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- gpt-4.1 (legacy): input $2.00 / cached input $0.50 / output $8.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- gpt-4o (legacy): input $2.50 / cached input $1.25 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- gpt-4o-mini (legacy): input $0.15 / cached input $0.075 / output $0.60 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- Batch API: exactly 50% of Standard input and output for every model above. Batch cached input: astra $0.20, terra $0.025, luna $0.005, sol $0.25. No batch cached price is shown for gpt-4.1 / gpt-4o / gpt-4o-mini, so the engine does not stack batch and caching for those — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- Prompt caching: the page shows cached-input prices but no minimum prompt length. **Assumption:** 1,024-token minimum, cache writes billed at the normal input price (no write premium), 5-minute lifetime. The short lifetime is deliberately conservative: it means more cache writes, so savings are understated, never overstated.
- Not modelled: long-context rates (above 272K input tokens), Fast/Flex/Priority tiers, background completion windows, and the 10% regional-processing uplift.

## Anthropic

Source: https://platform.claude.com/docs/en/about-claude/pricing (redirect target of https://docs.claude.com/en/docs/about-claude/pricing)

- claude-fable-5-2: input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- claude-opus-5-5: input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- claude-sonnet-5-5: input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- claude-haiku-5-5 (prompts up to 100,000 tokens): input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- claude-sonnet-4-6 (legacy): input $3.00 / output $15.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- claude-haiku-4-5 (legacy): input $1.00 / output $5.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- Prompt caching (5-minute write / read per 1M tokens): Fable 5.2 $10.00 / $0.20; Opus 5.5 $5.00 / $0.20; Sonnet 5.5 $2.50 / $0.10; Haiku 5.5 $0.125 / $0.01; Sonnet 4.6 $3.75 / $0.30; Haiku 4.5 $1.25 / $0.10 — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- Minimum cacheable prompt: 512 tokens (Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5); 1,024 tokens (Sonnet 4.6); 4,096 tokens (Haiku 4.5). Shorter prompts are processed without caching — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-17
- Batch API: 50% off input and output for every model above — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17. The page does not show a stacked batch + cache-read price, so the engine does not stack them.
- Not modelled: 1-hour cache writes (2x input), Haiku 5.5 prompts over 100,000 tokens (5x rates), the data-residency 1.1x multiplier.

## Google (Gemini)

Source: https://aistudio.google.com/docs/pricing (redirect target of https://ai.google.dev/gemini-api/docs/pricing)

- gemini-4-carbon: input $4.00 / output $20.00 per 1M tokens; context caching (implicit only) $0.20; no batch price listed — https://aistudio.google.com/docs/pricing — checked 2026-12-17
- gemini-3.1-pro-preview (prompts up to 200K tokens): input $2.00 / output $12.00 per 1M tokens; context caching $0.20; batch input $1.00 / output $6.00 / caching $0.20 — https://aistudio.google.com/docs/pricing — checked 2026-12-17
- gemini-3.8-flash: input $0.75 / output $3.75 per 1M tokens; context caching $0.075; batch input $0.375 / output $1.875 / caching $0.0375 — https://aistudio.google.com/docs/pricing — checked 2026-12-17. **These prices apply through 2026-12-31. From 2027-01-01 the page lists input $1.50 / output $7.50 / caching $0.15.** The engine must be updated on that date.
- gemini-3.5-flash-lite: input $0.30 / output $2.50 per 1M tokens; context caching $0.03; batch input $0.15 / output $1.25 / caching $0.015 — https://aistudio.google.com/docs/pricing — checked 2026-12-17
- Caching minimum: implicit caching needs at least 4,096 input tokens on Gemini 3 and Gemini 4 models. No write fee or storage fee for implicit caching — https://aistudio.google.com/docs/caching — checked 2026-12-17. **Assumption:** cache lifetime of 5 minutes (not stated for implicit caching; conservative).
- Not modelled: prompts over 200K tokens on Pro, explicit caching storage fees ($/1M tokens per hour), Flex and Priority tiers.
- Free tier (used by TokenTrim's own AI intake): gemini-3.8-flash input and output are "Free of charge" on the Free Tier, and the Free Tier row "Used to improve our products" is "Yes" — https://aistudio.google.com/docs/pricing — checked 2026-12-17. "New accounts begin on the Free Tier"; the Paid Tier needs a linked billing account and a minimum $5 prepayment — https://aistudio.google.com/docs/billing — checked 2026-12-17. Free-tier rate limits for text models are not published on the docs page; they are shown per project at https://aistudio.google.com/rate-limit.

## Mistral

Source: https://docs.mistral.ai/inference/pricing (linked from https://mistral.ai/pricing)

- mistral-large-4-0: input $0.70 / cached input $0.07 / output $2.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- mistral-small-4-0-26-03: input $0.15 / output $0.60 per 1M tokens; no cached-input price listed — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- ministral-3-3b-25-12: input $0.10 / output $0.10 per 1M tokens; no cached-input price listed — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- Batch: "Batch processing, for high-volume work, reduces the price by 50%" (pricing FAQ) — https://mistral.ai/pricing — checked 2026-12-17. The per-model batch columns were empty in the table, so the engine uses the FAQ's 50%.
- **Assumption:** no minimum cache length is stated, so the engine uses none. Cache lifetime assumed 5 minutes.
- Mistral Medium 3.5 is deprecated (since 2026-10-31) and has no listed price, so it is not in the catalog — https://docs.mistral.ai/models/mistral-medium-3-5-26-04

## DeepSeek

Source: https://api-docs.deepseek.com/quick_start/pricing

- deepseek-v4-pro: input $1.32 (cache miss) / $0.044 (cache hit) / output $3.96 per 1M tokens, **peak** rates — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- deepseek-flash (served by DeepSeek-V4.1-Flash-1214): input $0.30 (cache miss) / $0.006 (cache hit) / output $1.20 per 1M tokens, **peak** rates — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- Off-peak rates are half of peak. The engine uses peak rates so savings are never overstated.
- Caching is automatic and best-effort, with no minimum length stated. Unused cache is cleared "usually within a few hours to a few days" — https://api-docs.deepseek.com/guides/kv_cache — checked 2026-12-17. **Assumption:** 60-minute lifetime.
- Batch: no Batch API is documented, so the engine gives DeepSeek no batch savings.
- DeepSeek sells only two chat models, so there is no separate mid-tier model.

## Groq (open-weight models)

Source: https://console.groq.com/docs/models (https://groq.com/pricing renders its table client-side and showed no prices)

- openai/gpt-oss-120b: input $0.33 / output $0.71 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-17
- qwen/qwen3.8-27b (preview): input $0.80 / output $4.00 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-17
- openai/gpt-oss-20b: input $0.17 / output $0.36 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-17
- Prompt caching: "50% discount for cached input tokens", no extra cost, entries expire after 2 hours without use. Supported on gpt-oss-20b and gpt-oss-120b — https://console.groq.com/docs/prompt-caching — checked 2026-12-17
- Batch: "50% cost discount compared to synchronous API pricing". Supported on gpt-oss-20b and gpt-oss-120b (not on Qwen). "The batch discount does not stack with prompt caching discounts" — https://console.groq.com/docs/batch — checked 2026-12-17
- Llama 3.1 8B and Llama 3.3 70B are listed as "Contact Sales" with no public per-token price, so they are not in the catalog.

## Meterline committed capacity

- Flat 20% off list price, applied to the bill after all other levers. **This is an assignment assumption, not a real offer.**
