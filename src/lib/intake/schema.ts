import { z } from "zod";
import { LIMITS, MODEL_IDS, TASK_DEFAULTS } from "@/lib/domain/schema";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/domain/types";
import { newLineId, type DraftLine, type FieldKey, type Provenance } from "@/lib/workload/draft";

/**
 * The shape we ask the LLM to return (sent as a JSON Schema via structured output).
 * Every field carries a `source` so the model must say whether the user stated a
 * value or the model inferred it. `null` means "not given and not inferable".
 * Range checks are deliberately NOT in this schema: structured output only
 * guarantees the shape, so we enforce ranges in code below.
 */
const sourced = <T extends z.ZodType>(value: T) =>
  z.object({
    value: value.nullable(),
    source: z.enum(["stated", "inferred"]),
  });

export const IntakeOutputSchema = z.object({
  lines: z.array(
    z.object({
      label: z.string(),
      modelMention: z.string().nullable(),
      modelId: sourced(z.enum(MODEL_IDS)),
      requestsPerMonth: sourced(z.number()),
      inputTokens: sourced(z.number()),
      outputTokens: sourced(z.number()),
      taskType: sourced(z.enum(TASK_TYPES)),
      quality: sourced(z.enum(QUALITY_REQUIREMENTS)),
      cachedPrefixShare: sourced(z.number()),
      batchShare: sourced(z.number()),
    }),
  ),
  unsupported: z.array(z.string()),
});
export type IntakeOutput = z.infer<typeof IntakeOutputSchema>;

export type IntakeValidation =
  | { ok: true; lines: DraftLine[]; warnings: string[] }
  | { ok: false; reason: "invalid_output" | "no_workload"; detail: string };

type Sourced<T> = { value: T | null; source: "stated" | "inferred" };

/** Number in range, rounded to an integer, or null if unusable. */
function wholeNumber(n: number | null, min: number, max: number): number | null {
  if (n === null || !Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  return rounded >= min && rounded <= max ? rounded : null;
}

/**
 * A 0..1 share. Models sometimes answer "60" when asked for 0.6; a value in
 * (1, 100] is read as a percentage and flagged as inferred so the user checks it.
 */
function share(n: number | null): { value: number | null; rescaled: boolean } {
  if (n === null || !Number.isFinite(n) || n < 0) return { value: null, rescaled: false };
  if (n <= 1) return { value: n, rescaled: false };
  if (n <= 100) return { value: n / 100, rescaled: true };
  return { value: null, rescaled: false };
}

/**
 * Validate raw LLM output and turn it into editable draft lines.
 * Structural problems reject the whole output (the caller falls back to the
 * manual form). Out-of-range values reject just that field, which is then
 * filled with a flagged default, so one bad number doesn't discard the rest.
 */
export function validateIntakeOutput(raw: unknown): IntakeValidation {
  const parsed = IntakeOutputSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      reason: "invalid_output",
      detail: `${first?.path.join(".") || "output"}: ${first?.message ?? "invalid"}`,
    };
  }
  const { unsupported } = parsed.data;
  // A line with neither a model nor a volume has nothing to calculate from. Models
  // sometimes invent one for off-topic text (see PROMPTS.md), so drop it in code
  // rather than trusting the prompt alone.
  const rawLines = parsed.data.lines.filter(
    (l) => l.modelId.value !== null || l.requestsPerMonth.value !== null,
  );
  if (rawLines.length === 0) {
    return { ok: false, reason: "no_workload", detail: "No workload found in the description" };
  }

  const warnings: string[] = unsupported.map(
    (u) => `"${u}" isn't in our model list, so it was left out. Add it manually as the closest model.`,
  );
  if (rawLines.length > LIMITS.maxLines) {
    warnings.push(`Only the first ${LIMITS.maxLines} workloads were kept.`);
  }

  const lines = rawLines.slice(0, LIMITS.maxLines).map((line, index): DraftLine => {
    const provenance: Partial<Record<FieldKey, Provenance>> = {};
    const mark = (key: FieldKey, s: Sourced<unknown>, usable: boolean) => {
      if (!usable) provenance[key] = "default";
      else if (s.source === "inferred") provenance[key] = "inferred";
    };

    const taskType = line.taskType.value ?? "chat";
    mark("taskType", line.taskType, line.taskType.value !== null);
    const quality = line.quality.value ?? "good_enough";
    mark("quality", line.quality, line.quality.value !== null);

    const modelId = line.modelId.value ?? "";
    if (modelId === "") provenance.modelId = "missing";
    else if (line.modelId.source === "inferred") provenance.modelId = "inferred";

    const requests = wholeNumber(line.requestsPerMonth.value, 1, LIMITS.maxRequestsPerMonth);
    if (requests === null) provenance.requestsPerMonth = "missing";
    else if (line.requestsPerMonth.source === "inferred") provenance.requestsPerMonth = "inferred";

    const defaults = TASK_DEFAULTS[taskType];
    const input = wholeNumber(line.inputTokens.value, 1, LIMITS.maxInputTokens);
    mark("inputTokens", line.inputTokens, input !== null);
    const output = wholeNumber(line.outputTokens.value, 0, LIMITS.maxOutputTokens);
    mark("outputTokens", line.outputTokens, output !== null);

    const prefix = share(line.cachedPrefixShare.value);
    mark("cachedPrefixShare", line.cachedPrefixShare, prefix.value !== null);
    if (prefix.rescaled) provenance.cachedPrefixShare = "inferred";
    const batch = share(line.batchShare.value);
    mark("batchShare", line.batchShare, batch.value !== null);
    if (batch.rescaled) provenance.batchShare = "inferred";

    const label = line.label.trim().slice(0, LIMITS.maxLabelLength) || `Workload ${index + 1}`;

    return {
      id: newLineId(),
      label,
      modelId,
      requestsPerMonth: requests,
      inputTokens: input ?? defaults.inputTokens,
      outputTokens: output ?? defaults.outputTokens,
      taskType,
      quality,
      // Never assume caching or batch savings the user didn't describe.
      cachedPrefixShare: prefix.value ?? 0,
      batchShare: batch.value ?? 0,
      provenance,
    };
  });

  return { ok: true, lines, warnings };
}
