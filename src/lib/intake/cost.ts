import { findModel } from "@/lib/domain/catalog";
import { INTAKE_LIMITS } from "@/lib/guard/limits";
import { INTAKE_SYSTEM_PROMPT } from "./prompt";
import type { LlmUsage } from "./run";

/**
 * Cost of intake calls, priced from the same cited catalog as the cost engine.
 * Provider-neutral: works for whichever catalog model runs the intake.
 *
 * On a free tier the real bill is $0, but we still count list price against the
 * daily cap. That keeps the cap meaningful if the key is ever moved to a paid
 * tier, and it can only make the cap stricter, never looser.
 */

/** Covers thinking at a low level plus the JSON for up to 10 lines. */
export const INTAKE_MAX_OUTPUT_TOKENS = 4_000;
export const INTAKE_TIMEOUT_MS = 20_000;

function pricing(modelId: string) {
  const model = findModel(modelId);
  if (!model) throw new Error(`Intake model "${modelId}" is not in the catalog`);
  return model.pricing;
}

/** USD cost of one call, from the API's reported usage and our cited prices. */
export function intakeCost(modelId: string, usage: LlmUsage): number {
  const p = pricing(modelId);
  return (
    (usage.inputTokens * p.inputPerM +
      usage.cacheWriteTokens * (p.cacheWritePerM ?? p.inputPerM) +
      usage.cacheReadTokens * (p.cacheReadPerM ?? p.inputPerM) +
      usage.outputTokens * p.outputPerM) /
    1_000_000
  );
}

/**
 * Worst-case cost of one call: every input token billed at the dearest input
 * rate and the full output budget used. Characters are an upper bound on
 * tokens, so this can only overestimate.
 */
export function intakeWorstCaseUsd(modelId: string): number {
  const p = pricing(modelId);
  const maxInputTokens = INTAKE_SYSTEM_PROMPT.length + INTAKE_LIMITS.maxChars + 200;
  const inputRate = Math.max(p.inputPerM, p.cacheWritePerM ?? 0);
  return (maxInputTokens * inputRate + INTAKE_MAX_OUTPUT_TOKENS * p.outputPerM) / 1_000_000;
}
