import { z } from "zod";
import { LIMITS } from "@/lib/domain/schema";
import { DraftLineSchema, type DraftLine } from "./draft";

/**
 * Form state is kept in localStorage so a reload never loses work.
 * The key carries a version: if the shape ever changes we bump it, and old saved
 * state is ignored instead of crashing the form. Saved state is validated on
 * load because anything in localStorage can be stale or hand-edited.
 */
export const STORAGE_KEY = "tokentrim:workload:v1";

export interface SavedForm {
  version: 1;
  intakeText: string;
  lines: DraftLine[];
}

const SavedFormSchema = z.object({
  version: z.literal(1),
  intakeText: z.string().max(10_000),
  lines: z.array(DraftLineSchema).max(LIMITS.maxLines),
});

/** Parse saved state; returns null for anything missing, old or corrupt. */
export function parseSavedForm(raw: string | null): SavedForm | null {
  if (!raw) return null;
  try {
    const result = SavedFormSchema.safeParse(JSON.parse(raw));
    return result.success ? (result.data as SavedForm) : null;
  } catch {
    return null;
  }
}

export function serializeForm(form: Omit<SavedForm, "version">): string {
  return JSON.stringify({ version: 1, ...form } satisfies SavedForm);
}
