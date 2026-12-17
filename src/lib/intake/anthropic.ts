import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { INTAKE_MAX_OUTPUT_TOKENS, INTAKE_TIMEOUT_MS } from "./cost";
import { buildUserMessage, INTAKE_SYSTEM_PROMPT } from "./prompt";
import { LlmTimeoutError, type IntakeLlm, type LlmUsage } from "./run";
import { IntakeOutputSchema } from "./schema";

/**
 * Optional server-only adapter that runs the intake on Claude (paid API).
 * Selected with INTAKE_PROVIDER=anthropic. The default is Gemini's free tier.
 */
export const DEFAULT_ANTHROPIC_MODEL = "claude-haiku-5-5";

export function createAnthropicIntake(apiKey: string, modelId: string): IntakeLlm {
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
