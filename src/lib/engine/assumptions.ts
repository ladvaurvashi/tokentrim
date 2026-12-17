import type { QualityRequirement, TaskType, Tier } from "@/lib/domain/types";

/**
 * Every judgment call the cost engine makes lives in this file, so a reviewer can
 * challenge the numbers in one place. Each value is explained in ARCHITECTURE.md.
 */

/**
 * Share of requests we assume are "easy" enough to route to a small model while
 * the rest stay on the main model. Conservative on purpose: RouteLLM
 * (arXiv:2406.18665) reports routing well over half of traffic to a weaker model
 * at ~95% of strong-model quality on chat benchmarks, but production traffic is
 * messier than benchmarks and a mis-routed request costs trust. Classification is 0
 * because the whole line is already eligible for a downgrade; a router on top adds
 * latency for little gain.
 */
export const ROUTING_EASY_SHARE: Record<TaskType, number> = {
  chat: 0.3,
  classification: 0,
  summarisation: 0.2,
  codegen: 0.2,
  rag: 0.3,
  agentic: 0.1,
};

/** Meterline committed-use discount. Assignment assumption, not a real offer. */
export const METERLINE_DISCOUNT = 0.2;

/** Days per month used to turn cache TTLs into a monthly count of cache writes. */
export const DAYS_PER_MONTH = 30;

/** Verdict thresholds, in USD per month of DIY savings (Meterline excluded). */
export const HIGH_SAVINGS_USD = 1000;
export const LOW_SAVINGS_USD = 50;
/** Below this share of current spend we call a setup "already efficient". */
export const EFFICIENT_SHARE = 0.05;

/** Which tiers satisfy each quality requirement. */
export const ACCEPTED_TIERS: Record<QualityRequirement, readonly Tier[]> = {
  frontier: ["frontier"],
  good_enough: ["frontier", "strong"],
  cheapest: ["frontier", "strong", "basic"],
};

export function tierMeets(tier: Tier, quality: QualityRequirement): boolean {
  return ACCEPTED_TIERS[quality].includes(tier);
}
