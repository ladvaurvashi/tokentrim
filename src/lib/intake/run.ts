import type { SpendCap } from "@/lib/guard/limits";
import { INTAKE_LIMITS } from "@/lib/guard/limits";
import { validateIntakeOutput } from "./schema";
import { failure, type IntakeResponse } from "./types";

export interface LlmUsage {
  inputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
}

export type LlmCallResult =
  | { kind: "ok"; output: unknown; usage: LlmUsage }
  /** The model stopped early (refusal, hit max_tokens): output can't be trusted. */
  | { kind: "incomplete"; usage: LlmUsage };

export class LlmTimeoutError extends Error {}

/** Anything that turns a description into raw structured output. */
export type IntakeLlm = (description: string) => Promise<LlmCallResult>;

export interface IntakeDeps {
  llm: IntakeLlm | null;
  spendCap: SpendCap;
  /** Upper bound on one call's cost, reserved before the call. */
  worstCaseUsd: number;
  costOf: (usage: LlmUsage) => number;
  /** Server-side log for failed calls. Never receives the user's text or keys. */
  logError?: (event: string, detail: Record<string, unknown>) => void;
}

/**
 * Run the AI intake with every guard in order: input checks, the kill switch,
 * the spend-cap reservation, the call, then validation. Every failure returns a
 * typed reason (never throws), so the UI can always fall back to the form.
 */
export async function runIntake(description: string, deps: IntakeDeps): Promise<IntakeResponse> {
  const text = description.trim();
  if (text.length === 0) return failure("empty");
  if (text.length > INTAKE_LIMITS.maxChars) return failure("too_long");
  if (!deps.llm) return failure("disabled");

  // Fail closed: if the budget store is unreachable, no LLM call is made.
  let reservation: Awaited<ReturnType<SpendCap["reserve"]>>;
  try {
    reservation = await deps.spendCap.reserve(deps.worstCaseUsd);
  } catch (error) {
    deps.logError?.("spend_cap_unavailable", {
      message: error instanceof Error ? error.message.slice(0, 300) : undefined,
    });
    return failure("disabled");
  }
  if (!reservation.ok) return failure("budget_exhausted");

  let actualUsd = deps.worstCaseUsd; // if we can't read usage, assume the worst
  try {
    const result = await deps.llm(text);
    actualUsd = deps.costOf(result.usage);
    if (result.kind === "incomplete") return failure("invalid_output");

    const validation = validateIntakeOutput(result.output);
    if (!validation.ok) return failure(validation.reason);
    return { ok: true, lines: validation.lines, warnings: validation.warnings };
  } catch (error) {
    const timeout = error instanceof LlmTimeoutError;
    deps.logError?.("intake_llm_failed", {
      reason: timeout ? "timeout" : "llm_error",
      name: error instanceof Error ? error.name : typeof error,
      status: (error as { status?: unknown })?.status,
      message: error instanceof Error ? error.message.slice(0, 300) : undefined,
    });
    return failure(timeout ? "timeout" : "llm_error");
  } finally {
    // A failed settle must not turn the user's result into an error. The
    // reservation then stays counted at worst case, which errs on the safe side.
    try {
      await deps.spendCap.settle(reservation.reservedMicros, actualUsd);
    } catch (error) {
      deps.logError?.("spend_cap_settle_failed", {
        message: error instanceof Error ? error.message.slice(0, 300) : undefined,
      });
    }
  }
}
