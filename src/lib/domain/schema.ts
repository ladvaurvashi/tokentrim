import { z } from "zod";
import { MODELS } from "./catalog";
import { QUALITY_REQUIREMENTS, TASK_TYPES, type TaskType, type WorkloadLine } from "./types";

/**
 * Bounds on user-supplied numbers. Generous enough for real workloads, tight
 * enough to reject typos and garbage. Shared by the form, the API and the
 * intake validator, so every entry point enforces the same rules.
 */
export const LIMITS = {
  maxLines: 10,
  maxLabelLength: 80,
  maxRequestsPerMonth: 10_000_000_000,
  maxInputTokens: 2_000_000,
  maxOutputTokens: 200_000,
} as const;

export const MODEL_IDS = MODELS.map((m) => m.id) as [string, ...string[]];

export const WorkloadLineSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().min(1, "Give this line a name").max(LIMITS.maxLabelLength),
  modelId: z.enum(MODEL_IDS, { message: "Choose a model" }),
  requestsPerMonth: z
    .number({ message: "Enter requests per month" })
    .int("Use a whole number")
    .min(1, "At least 1 request")
    .max(LIMITS.maxRequestsPerMonth),
  inputTokens: z
    .number({ message: "Enter input tokens" })
    .int("Use a whole number")
    .min(1, "At least 1 token")
    .max(LIMITS.maxInputTokens),
  outputTokens: z
    .number({ message: "Enter output tokens" })
    .int("Use a whole number")
    .min(0)
    .max(LIMITS.maxOutputTokens),
  taskType: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY_REQUIREMENTS),
  cachedPrefixShare: z.number().min(0).max(1),
  batchShare: z.number().min(0).max(1),
}) satisfies z.ZodType<WorkloadLine>;

export const WorkloadSchema = z.array(WorkloadLineSchema).min(1).max(LIMITS.maxLines);

/**
 * Typical token sizes per task type, used only when the user (or the intake)
 * gives none. Every value filled from here is flagged "default" in the UI so the
 * user knows to check it. Sources and reasoning: PROMPTS.md.
 */
export const TASK_DEFAULTS: Record<TaskType, { inputTokens: number; outputTokens: number }> = {
  chat: { inputTokens: 1_500, outputTokens: 300 },
  classification: { inputTokens: 500, outputTokens: 20 },
  summarisation: { inputTokens: 3_000, outputTokens: 300 },
  codegen: { inputTokens: 2_000, outputTokens: 800 },
  rag: { inputTokens: 4_000, outputTokens: 400 },
  agentic: { inputTokens: 8_000, outputTokens: 1_000 },
};
