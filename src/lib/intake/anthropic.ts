import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { findModel } from "@/lib/domain/catalog";
import { INTAKE_LIMITS } from "@/lib/guard/limits";
import { buildUserMessage, INTAKE_SYSTEM_PROMPT } from "./prompt";
import { LlmTimeoutError, type IntakeLlm, type LlmUsage } from "./run";
import { IntakeOutputSchema } from "./schema";

/**
 * Server-only adapter that calls Claude for the intake. Imported only by the
 * API route, so the API key never reaches the browser bundle.
 */

export const DEFAULT_INTAKE_MODEL = "claude-opus-5-5";
/** Covers adaptive thinking at low effort plus the JSON for up to 10 lines. */
export const INTAKE_MAX_OUTPUT_TOKENS = 4_000;
export const INTAKE_TIMEOUT_MS = 20_000;

function pricing(modelId: string) {
  const model = findModel(modelId);
  if (!model || model.provider !== "anthropic") {
    throw new Error(`INTAKE_MODEL must be an Anthropic model from the catalog, got "${modelId}"`);
  }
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
 * Worst-case cost of one call: every input token billed at the cache-write rate
 * (the dearest input rate) and the full output budget used. Characters are an
 * upper bound on tokens, so this can only overestimate.
 */
export function intakeWorstCaseUsd(modelId: string): number {
  const p = pricing(modelId);
  const maxInputTokens = INTAKE_SYSTEM_PROMPT.length + INTAKE_LIMITS.maxChars + 200;
  const inputRate = Math.max(p.inputPerM, p.cacheWritePerM ?? 0);
  return (maxInputTokens * inputRate + INTAKE_MAX_OUTPUT_TOKENS * p.outputPerM) / 1_000_000;
}

export function createAnthropicIntake(apiKey: string, modelId: string): IntakeLlm {
  pricing(modelId); // fail fast on a bad INTAKE_MODEL
  const client = new Anthropic({ apiKey, timeout: INTAKE_TIMEOUT_MS, maxRetries: 1 });

  return async (description) => {
    let response;
    try {
      response = await client.messages.parse({
        model: modelId,
        max_tokens: INTAKE_MAX_OUTPUT_TOKENS,
        system: [
          // Identical on every call, so the provider caches it.
          { type: "text", text: INTAKE_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
        ],
        messages: [{ role: "user", content: buildUserMessage(description) }],
        output_config: {
          format: zodOutputFormat(IntakeOutputSchema),
          // Extraction is a simple task; low effort keeps latency and cost down.
          effort: "low",
        },
      });
    } catch (error) {
      if (error instanceof Anthropic.APIConnectionTimeoutError) throw new LlmTimeoutError();
      throw error;
    }

    const usage: LlmUsage = {
      inputTokens: response.usage.input_tokens,
      cacheWriteTokens: response.usage.cache_creation_input_tokens ?? 0,
      cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
      outputTokens: response.usage.output_tokens,
    };
    if (response.stop_reason !== "end_turn" || response.parsed_output == null) {
      return { kind: "incomplete", usage };
    }
    return { kind: "ok", output: response.parsed_output, usage };
  };
}
