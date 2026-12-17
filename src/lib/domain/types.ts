/**
 * Core domain types shared by the cost engine, the intake validator and the UI.
 * Everything in this file is plain data: no I/O, no framework imports.
 */

export const PROVIDER_IDS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarisation",
  "codegen",
  "rag",
  "agentic",
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = ["frontier", "good_enough", "cheapest"] as const;
export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

/** Quality tier of a model *for a given task type*. See MODEL_TIERS.md. */
export const TIERS = ["frontier", "strong", "basic", "unsuitable"] as const;
export type Tier = (typeof TIERS)[number];

export type SizeClass = "flagship" | "mid" | "small";

/** All prices are USD per 1M tokens. `null` means "not offered for this model". */
export interface ModelPricing {
  inputPerM: number;
  outputPerM: number;
  /** Price of a cached-prefix read (cache hit). null = no prompt caching. */
  cacheReadPerM: number | null;
  /** Price of writing the prefix into the cache. For automatic caching this equals inputPerM. */
  cacheWritePerM: number | null;
  /** Prefixes shorter than this are never cached by the provider. */
  cacheMinTokens: number;
  /** How long an unused cache entry lives. Drives how many writes we assume per month. */
  cacheTtlMinutes: number;
  batchInputPerM: number | null;
  batchOutputPerM: number | null;
  /**
   * Cache-read price inside a batch job. null = the pricing page does not show a
   * stacked price, so the engine never stacks batch and caching for this model.
   */
  batchCacheReadPerM: number | null;
}

export interface Model {
  id: string;
  provider: ProviderId;
  name: string;
  sizeClass: SizeClass;
  /** Older models we accept as a *current* model but never recommend as a target. */
  legacy: boolean;
  pricing: ModelPricing;
  /** Official pricing page this model's numbers were taken from. */
  pricingUrl: string;
  tiers: Record<TaskType, Tier>;
}

export interface Provider {
  id: ProviderId;
  name: string;
}

/** One line of a workload, e.g. "support chat on GPT-6.3 Astra". */
export interface WorkloadLine {
  id: string;
  label: string;
  modelId: string;
  requestsPerMonth: number;
  inputTokens: number;
  outputTokens: number;
  taskType: TaskType;
  quality: QualityRequirement;
  /** 0..1: share of input tokens that are an identical repeated prefix. */
  cachedPrefixShare: number;
  /** 0..1: share of requests that can wait up to 24h. */
  batchShare: number;
}
