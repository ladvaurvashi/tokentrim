import { z } from "zod";
import { LIMITS, MODEL_IDS, WorkloadLineSchema } from "@/lib/domain/schema";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "@/lib/domain/types";

/**
 * Where a field's value came from. A field with no entry was typed by the user
 * (or stated outright in their description), so it needs no badge.
 *  - inferred: the AI intake guessed it from context ("chatbot" => chat)
 *  - default:  nothing was given; we filled a typical value from TASK_DEFAULTS
 *  - missing:  nothing was given and there is no safe default (the model)
 */
export type Provenance = "inferred" | "default" | "missing";
export const PROVENANCES = ["inferred", "default", "missing"] as const;

export const FIELD_KEYS = [
  "modelId",
  "requestsPerMonth",
  "inputTokens",
  "outputTokens",
  "taskType",
  "quality",
  "cachedPrefixShare",
  "batchShare",
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

/** A workload line while it is being edited: numbers may be empty. */
export interface DraftLine {
  id: string;
  label: string;
  /** "" until the user picks a model. */
  modelId: string;
  requestsPerMonth: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  taskType: TaskType;
  quality: QualityRequirement;
  cachedPrefixShare: number;
  batchShare: number;
  provenance: Partial<Record<FieldKey, Provenance>>;
}

const nullableNumber = z.number().finite().nullable();

export const DraftLineSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().max(LIMITS.maxLabelLength),
  modelId: z.union([z.enum(MODEL_IDS), z.literal("")]),
  requestsPerMonth: nullableNumber,
  inputTokens: nullableNumber,
  outputTokens: nullableNumber,
  taskType: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY_REQUIREMENTS),
  cachedPrefixShare: z.number().min(0).max(1),
  batchShare: z.number().min(0).max(1),
  provenance: z.partialRecord(z.enum(FIELD_KEYS), z.enum(PROVENANCES)),
}) satisfies z.ZodType<DraftLine>;

export function newLineId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function emptyDraft(index: number): DraftLine {
  return {
    id: newLineId(),
    label: `Workload ${index + 1}`,
    modelId: "",
    requestsPerMonth: null,
    inputTokens: null,
    outputTokens: null,
    taskType: "chat",
    quality: "good_enough",
    cachedPrefixShare: 0,
    batchShare: 0,
    provenance: {},
  };
}

export type LineErrors = Partial<Record<keyof WorkloadLine, string>>;

export type DraftValidation =
  | { ok: true; lines: WorkloadLine[] }
  | { ok: false; errors: LineErrors[] };

/** Validate every draft line. Only a fully valid workload reaches the engine. */
export function validateDrafts(drafts: readonly DraftLine[]): DraftValidation {
  const lines: WorkloadLine[] = [];
  const errors: LineErrors[] = [];
  let ok = drafts.length > 0;
  for (const draft of drafts) {
    // Zod object schemas strip unknown keys, so `provenance` is dropped here.
    const result = WorkloadLineSchema.safeParse(draft);
    if (result.success) {
      lines.push(result.data);
      errors.push({});
    } else {
      ok = false;
      const lineErrors: LineErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof WorkloadLine;
        lineErrors[key] ??= issue.message;
      }
      errors.push(lineErrors);
    }
  }
  return ok ? { ok: true, lines } : { ok: false, errors };
}
