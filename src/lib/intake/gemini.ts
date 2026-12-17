import { FinishReason, GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { INTAKE_MAX_OUTPUT_TOKENS, INTAKE_TIMEOUT_MS } from "./cost";
import { buildUserMessage, INTAKE_SYSTEM_PROMPT } from "./prompt";
import { LlmTimeoutError, type IntakeLlm, type LlmUsage } from "./run";
import { IntakeOutputSchema } from "./schema";

/**
 * Server-only adapter that runs the intake on Google Gemini, free of charge on
 * Google's free tier (see PRICING_SOURCES.md). Free-tier prompts may be used by
 * Google to improve its products, which the FAQ discloses.
 *
 * Default model is Flash-Lite, not Flash: on the free tier (measured 2026-12-17)
 * gemini-3.8-flash took 60-140s to answer even a one-word prompt, past our 20s
 * timeout, while gemini-3.5-flash-lite answered the full intake in ~2s.
 * Details in PROMPTS.md.
 */
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

/** JSON Schema for the response, generated once from the same Zod schema we validate with. */
const RESPONSE_SCHEMA = z.toJSONSchema(IntakeOutputSchema);

export function createGeminiIntake(apiKey: string, modelId: string): IntakeLlm {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      // One quick retry on transient server errors (free-tier "overloaded").
      // Not on 429: retrying a rate limit a second later doesn't help.
      retryOptions: { attempts: 2, initialDelay: 0.5, maxDelay: 2, httpStatusCodes: [500, 502, 503, 504] },
    },
  });

  return async (description) => {
    const signal = AbortSignal.timeout(INTAKE_TIMEOUT_MS);
    let response;
    try {
      response = await ai.models.generateContent({
        model: modelId,
        contents: buildUserMessage(description),
        config: {
          systemInstruction: INTAKE_SYSTEM_PROMPT,
          responseMimeType: "application/json",
          responseJsonSchema: RESPONSE_SCHEMA,
          maxOutputTokens: INTAKE_MAX_OUTPUT_TOKENS,
          // Extraction is a simple task; low thinking keeps latency down.
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          abortSignal: signal,
        },
      });
    } catch (error) {
      if (signal.aborted) throw new LlmTimeoutError();
      throw error;
    }

    const meta = response.usageMetadata;
    const cached = meta?.cachedContentTokenCount ?? 0;
    const usage: LlmUsage = {
      // promptTokenCount includes cached tokens; bill those at the cache rate.
      inputTokens: Math.max(0, (meta?.promptTokenCount ?? 0) - cached),
      cacheWriteTokens: 0, // implicit caching has no write fee
      cacheReadTokens: cached,
      // Thinking tokens are billed as output.
      outputTokens: (meta?.candidatesTokenCount ?? 0) + (meta?.thoughtsTokenCount ?? 0),
    };

    const finish = response.candidates?.[0]?.finishReason;
    const text = response.text;
    if (finish !== FinishReason.STOP || !text) return { kind: "incomplete", usage };

    try {
      return { kind: "ok", output: JSON.parse(text), usage };
    } catch {
      return { kind: "incomplete", usage };
    }
  };
}
