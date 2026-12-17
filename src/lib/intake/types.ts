import type { DraftLine } from "@/lib/workload/draft";

/** Every way the AI intake can fail. In all of them the manual form keeps working. */
export type IntakeFailureReason =
  | "empty"
  | "too_long"
  | "rate_limited"
  | "disabled"
  | "budget_exhausted"
  | "timeout"
  | "llm_error"
  | "invalid_output"
  | "no_workload";

export type IntakeResponse =
  | { ok: true; lines: DraftLine[]; warnings: string[] }
  | { ok: false; reason: IntakeFailureReason; message: string };

export const FAILURE_MESSAGES: Record<IntakeFailureReason, string> = {
  empty: "Describe your workload first, or fill in the form below.",
  too_long: "That description is too long. Keep it under 2,000 characters, or use the form below.",
  rate_limited: "You've used the AI intake a lot in a short time. Try again in a minute, or fill in the form below.",
  disabled: "AI intake is switched off right now. The form below works the same way.",
  budget_exhausted:
    "AI intake has hit its daily budget and is paused until midnight UTC. The form below works exactly the same.",
  timeout: "The AI took too long to answer. Please fill in the form below instead.",
  llm_error: "The AI service is unavailable right now. Please fill in the form below instead.",
  invalid_output:
    "The AI returned something we couldn't trust, so we discarded it. Please fill in the form below instead.",
  no_workload:
    "We couldn't find an LLM workload in that description. Try naming the model, the task and a monthly volume, or use the form below.",
};

export function failure(reason: IntakeFailureReason): IntakeResponse {
  return { ok: false, reason, message: FAILURE_MESSAGES[reason] };
}
