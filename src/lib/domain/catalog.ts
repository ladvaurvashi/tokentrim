import type { Model, ModelPricing, Provider, ProviderId, TaskType, Tier } from "./types";

/**
 * Model catalog: prices and quality tiers.
 *
 * Every price here traces to PRICING_SOURCES.md (checked 2026-12-17).
 * Every tier traces to MODEL_TIERS.md.
 * If you change a number here, change it there too.
 */

export const PRICES_CHECKED_ON = "2026-12-17";

export const PRICING_URLS: Record<ProviderId, string> = {
  openai: "https://developers.openai.com/api/docs/pricing",
  anthropic: "https://platform.claude.com/docs/en/about-claude/pricing",
  google: "https://aistudio.google.com/docs/pricing",
  mistral: "https://docs.mistral.ai/inference/pricing",
  deepseek: "https://api-docs.deepseek.com/quick_start/pricing",
  groq: "https://console.groq.com/docs/models",
};

export const PROVIDERS: readonly Provider[] = [
  { id: "openai", name: "OpenAI" },
  { id: "anthropic", name: "Anthropic" },
  { id: "google", name: "Google Gemini" },
  { id: "mistral", name: "Mistral" },
  { id: "deepseek", name: "DeepSeek" },
  { id: "groq", name: "Groq (open-weight)" },
];

/** Tier shorthand, in TASK_TYPES order: chat, classification, summarisation, codegen, rag, agentic. */
function tiers(
  chat: Tier,
  classification: Tier,
  summarisation: Tier,
  codegen: Tier,
  rag: Tier,
  agentic: Tier,
): Record<TaskType, Tier> {
  return { chat, classification, summarisation, codegen, rag, agentic };
}

const ALL_FRONTIER = tiers("frontier", "frontier", "frontier", "frontier", "frontier", "frontier");

/** Pricing with no caching and no batch, to be spread and overridden. */
function base(inputPerM: number, outputPerM: number): ModelPricing {
  return {
    inputPerM,
    outputPerM,
    cacheReadPerM: null,
    cacheWritePerM: null,
    cacheMinTokens: 0,
    cacheTtlMinutes: 5,
    batchInputPerM: null,
    batchOutputPerM: null,
    batchCacheReadPerM: null,
  };
}

// OpenAI: caching is automatic, so a cache write is billed as normal input.
// The minimum cacheable prefix is not stated on the current pricing page; we use
// 1,024 tokens (assumption, see PRICING_SOURCES.md). TTL assumed 5 min (conservative).
function openai(
  input: number,
  cached: number,
  output: number,
  batchCached: number | null,
): ModelPricing {
  return {
    ...base(input, output),
    cacheReadPerM: cached,
    cacheWritePerM: input,
    cacheMinTokens: 1024,
    batchInputPerM: input / 2,
    batchOutputPerM: output / 2,
    batchCacheReadPerM: batchCached,
  };
}

// Anthropic: explicit caching, 5-minute TTL write = 1.25x input. Batch = 50% off.
// Batch + cache stacking is not shown as a price on the page, so we do not stack.
function anthropic(
  input: number,
  write5m: number,
  read: number,
  output: number,
  minTokens: number,
): ModelPricing {
  return {
    ...base(input, output),
    cacheReadPerM: read,
    cacheWritePerM: write5m,
    cacheMinTokens: minTokens,
    cacheTtlMinutes: 5,
    batchInputPerM: input / 2,
    batchOutputPerM: output / 2,
  };
}

// Google: implicit caching (no write fee, no storage fee), 4,096-token minimum on
// Gemini 3 and 4 models. Batch prices and batch caching prices are listed explicitly.
function gemini(
  input: number,
  output: number,
  cached: number,
  batch: { input: number; output: number; cached: number } | null,
): ModelPricing {
  return {
    ...base(input, output),
    cacheReadPerM: cached,
    cacheWritePerM: input,
    cacheMinTokens: 4096,
    batchInputPerM: batch?.input ?? null,
    batchOutputPerM: batch?.output ?? null,
    batchCacheReadPerM: batch?.cached ?? null,
  };
}

// Mistral: the pricing FAQ states batch is 50% off. No minimum cache length is stated.
function mistral(input: number, output: number, cached: number | null): ModelPricing {
  return {
    ...base(input, output),
    cacheReadPerM: cached,
    cacheWritePerM: cached === null ? null : input,
    batchInputPerM: input / 2,
    batchOutputPerM: output / 2,
  };
}

// DeepSeek: automatic disk cache, no Batch API. We use PEAK prices (off-peak is half)
// so that we never overstate savings. Cache lives "hours to days"; we assume 60 min.
function deepseek(missInput: number, hitInput: number, output: number): ModelPricing {
  return {
    ...base(missInput, output),
    cacheReadPerM: hitInput,
    cacheWritePerM: missInput,
    cacheTtlMinutes: 60,
  };
}

// Groq: 50% off cached input on gpt-oss models, 2-hour TTL; Batch is 50% off and
// explicitly "does not stack with prompt caching discounts".
function groq(input: number, output: number, opts: { cache: boolean; batch: boolean }): ModelPricing {
  return {
    ...base(input, output),
    cacheReadPerM: opts.cache ? input / 2 : null,
    cacheWritePerM: opts.cache ? input : null,
    cacheTtlMinutes: 120,
    batchInputPerM: opts.batch ? input / 2 : null,
    batchOutputPerM: opts.batch ? output / 2 : null,
  };
}

export const MODELS: readonly Model[] = [
  // ---------------- OpenAI ----------------
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    name: "GPT-6.3 Astra",
    sizeClass: "flagship",
    legacy: false,
    pricing: openai(8, 0.4, 40, 0.2),
    pricingUrl: PRICING_URLS.openai,
    tiers: ALL_FRONTIER,
  },
  {
    id: "gpt-6.1-terra",
    provider: "openai",
    name: "GPT-6.1 Terra",
    sizeClass: "mid",
    legacy: false,
    pricing: openai(1, 0.05, 5, 0.025),
    pricingUrl: PRICING_URLS.openai,
    tiers: tiers("strong", "strong", "strong", "strong", "strong", "strong"),
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    name: "GPT-6 Luna",
    sizeClass: "small",
    legacy: false,
    pricing: openai(0.1, 0.01, 0.5, 0.005),
    pricingUrl: PRICING_URLS.openai,
    tiers: tiers("basic", "basic", "basic", "basic", "basic", "unsuitable"),
  },
  {
    id: "gpt-5.6-sol",
    provider: "openai",
    name: "GPT-5.6 Sol",
    sizeClass: "flagship",
    legacy: true,
    pricing: openai(5, 0.5, 30, 0.25),
    pricingUrl: PRICING_URLS.openai,
    tiers: tiers("strong", "strong", "strong", "strong", "strong", "strong"),
  },
  {
    id: "gpt-4.1",
    provider: "openai",
    name: "GPT-4.1",
    sizeClass: "flagship",
    legacy: true,
    pricing: openai(2, 0.5, 8, null),
    pricingUrl: PRICING_URLS.openai,
    tiers: tiers("basic", "basic", "basic", "basic", "basic", "basic"),
  },
  {
    id: "gpt-4o",
    provider: "openai",
    name: "GPT-4o",
    sizeClass: "flagship",
    legacy: true,
    pricing: openai(2.5, 1.25, 10, null),
    pricingUrl: PRICING_URLS.openai,
    tiers: tiers("basic", "basic", "basic", "basic", "basic", "basic"),
  },
  {
    id: "gpt-4o-mini",
    provider: "openai",
    name: "GPT-4o mini",
    sizeClass: "small",
    legacy: true,
    pricing: openai(0.15, 0.075, 0.6, null),
    pricingUrl: PRICING_URLS.openai,
    tiers: tiers("basic", "basic", "basic", "unsuitable", "basic", "unsuitable"),
  },

  // ---------------- Anthropic ----------------
  {
    id: "claude-fable-5-2",
    provider: "anthropic",
    name: "Claude Fable 5.2",
    sizeClass: "flagship",
    legacy: false,
    pricing: anthropic(8, 10, 0.2, 40, 512),
    pricingUrl: PRICING_URLS.anthropic,
    tiers: ALL_FRONTIER,
  },
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    name: "Claude Opus 5.5",
    sizeClass: "flagship",
    legacy: false,
    pricing: anthropic(4, 5, 0.2, 20, 512),
    pricingUrl: PRICING_URLS.anthropic,
    tiers: ALL_FRONTIER,
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    name: "Claude Sonnet 5.5",
    sizeClass: "mid",
    legacy: false,
    pricing: anthropic(2, 2.5, 0.1, 10, 512),
    pricingUrl: PRICING_URLS.anthropic,
    tiers: ALL_FRONTIER,
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    name: "Claude Haiku 5.5",
    sizeClass: "small",
    legacy: false,
    // Prompts up to 100k tokens. Longer prompts are 5x; see PRICING_SOURCES.md.
    pricing: anthropic(0.1, 0.125, 0.01, 0.5, 512),
    pricingUrl: PRICING_URLS.anthropic,
    tiers: tiers("strong", "strong", "strong", "basic", "strong", "basic"),
  },
  {
    id: "claude-sonnet-4-6",
    provider: "anthropic",
    name: "Claude Sonnet 4.6",
    sizeClass: "mid",
    legacy: true,
    pricing: anthropic(3, 3.75, 0.3, 15, 1024),
    pricingUrl: PRICING_URLS.anthropic,
    tiers: tiers("strong", "strong", "strong", "strong", "strong", "strong"),
  },
  {
    id: "claude-haiku-4-5",
    provider: "anthropic",
    name: "Claude Haiku 4.5",
    sizeClass: "small",
    legacy: true,
    pricing: anthropic(1, 1.25, 0.1, 5, 4096),
    pricingUrl: PRICING_URLS.anthropic,
    tiers: tiers("basic", "basic", "basic", "basic", "basic", "basic"),
  },

  // ---------------- Google ----------------
  {
    id: "gemini-4-carbon",
    provider: "google",
    name: "Gemini 4 Carbon",
    sizeClass: "flagship",
    legacy: false,
    // Implicit caching only; no batch price listed for this model.
    pricing: gemini(4, 20, 0.2, null),
    pricingUrl: PRICING_URLS.google,
    tiers: ALL_FRONTIER,
  },
  {
    id: "gemini-3.1-pro-preview",
    provider: "google",
    name: "Gemini 3.1 Pro (preview)",
    sizeClass: "flagship",
    legacy: false,
    // Prompts <= 200k tokens.
    pricing: gemini(2, 12, 0.2, { input: 1, output: 6, cached: 0.2 }),
    pricingUrl: PRICING_URLS.google,
    tiers: tiers("strong", "strong", "strong", "strong", "strong", "basic"),
  },
  {
    id: "gemini-3.8-flash",
    provider: "google",
    name: "Gemini 3.8 Flash",
    sizeClass: "mid",
    legacy: false,
    // Price through 2026-12-31. Doubles on 2027-01-01; see PRICING_SOURCES.md.
    pricing: gemini(0.75, 3.75, 0.075, { input: 0.375, output: 1.875, cached: 0.0375 }),
    pricingUrl: PRICING_URLS.google,
    tiers: tiers("strong", "strong", "strong", "strong", "strong", "basic"),
  },
  {
    id: "gemini-3.5-flash-lite",
    provider: "google",
    name: "Gemini 3.5 Flash-Lite",
    sizeClass: "small",
    legacy: false,
    pricing: gemini(0.3, 2.5, 0.03, { input: 0.15, output: 1.25, cached: 0.015 }),
    pricingUrl: PRICING_URLS.google,
    tiers: tiers("basic", "basic", "basic", "unsuitable", "basic", "unsuitable"),
  },

  // ---------------- Mistral ----------------
  {
    id: "mistral-large-4-0",
    provider: "mistral",
    name: "Mistral Large 4",
    sizeClass: "flagship",
    legacy: false,
    pricing: mistral(0.7, 2.1, 0.07),
    pricingUrl: PRICING_URLS.mistral,
    tiers: tiers("basic", "basic", "basic", "basic", "basic", "unsuitable"),
  },
  {
    id: "mistral-small-4-0-26-03",
    provider: "mistral",
    name: "Mistral Small 4",
    sizeClass: "mid",
    legacy: false,
    pricing: mistral(0.15, 0.6, null),
    pricingUrl: PRICING_URLS.mistral,
    tiers: tiers("basic", "basic", "basic", "unsuitable", "basic", "unsuitable"),
  },
  {
    id: "ministral-3-3b-25-12",
    provider: "mistral",
    name: "Ministral 3 (3B)",
    sizeClass: "small",
    legacy: false,
    pricing: mistral(0.1, 0.1, null),
    pricingUrl: PRICING_URLS.mistral,
    tiers: tiers("unsuitable", "basic", "unsuitable", "unsuitable", "unsuitable", "unsuitable"),
  },

  // ---------------- DeepSeek ----------------
  // DeepSeek sells only two models. V4-Pro is the flagship; V4.1 Flash covers mid and small.
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    name: "DeepSeek V4 Pro",
    sizeClass: "flagship",
    legacy: false,
    pricing: deepseek(1.32, 0.044, 3.96),
    pricingUrl: PRICING_URLS.deepseek,
    tiers: tiers("strong", "basic", "basic", "basic", "basic", "unsuitable"),
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    name: "DeepSeek V4.1 Flash",
    sizeClass: "small",
    legacy: false,
    pricing: deepseek(0.3, 0.006, 1.2),
    pricingUrl: PRICING_URLS.deepseek,
    tiers: tiers("strong", "strong", "strong", "strong", "strong", "basic"),
  },

  // ---------------- Groq (open-weight) ----------------
  {
    id: "openai/gpt-oss-120b",
    provider: "groq",
    name: "gpt-oss-120b (Groq)",
    sizeClass: "flagship",
    legacy: false,
    pricing: groq(0.33, 0.71, { cache: true, batch: true }),
    pricingUrl: PRICING_URLS.groq,
    tiers: tiers("basic", "basic", "basic", "unsuitable", "basic", "unsuitable"),
  },
  {
    id: "qwen/qwen3.8-27b",
    provider: "groq",
    name: "Qwen3.8 27B (Groq, preview)",
    sizeClass: "mid",
    legacy: false,
    pricing: groq(0.8, 4, { cache: false, batch: false }),
    pricingUrl: PRICING_URLS.groq,
    tiers: tiers("unsuitable", "basic", "basic", "unsuitable", "unsuitable", "unsuitable"),
  },
  {
    id: "openai/gpt-oss-20b",
    provider: "groq",
    name: "gpt-oss-20b (Groq)",
    sizeClass: "small",
    legacy: false,
    pricing: groq(0.17, 0.36, { cache: true, batch: true }),
    pricingUrl: PRICING_URLS.groq,
    tiers: tiers("unsuitable", "basic", "basic", "unsuitable", "unsuitable", "unsuitable"),
  },
];

const MODELS_BY_ID = new Map(MODELS.map((m) => [m.id, m]));

export function getModel(id: string): Model {
  const model = MODELS_BY_ID.get(id);
  if (!model) throw new Error(`Unknown model id: ${id}`);
  return model;
}

export function findModel(id: string): Model | undefined {
  return MODELS_BY_ID.get(id);
}

export function modelsForProvider(provider: ProviderId): Model[] {
  return MODELS.filter((m) => m.provider === provider);
}
