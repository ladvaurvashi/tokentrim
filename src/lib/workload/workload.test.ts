import { describe, expect, it } from "vitest";
import { MemoryCounterStore } from "@/lib/guard/store";
import { rateLimit } from "@/lib/guard/limits";
import { emptyDraft, validateDrafts, type DraftLine } from "./draft";
import { parseSavedForm, serializeForm } from "./storage";

const filled = (): DraftLine => ({
  ...emptyDraft(0),
  modelId: "gpt-6.1-terra",
  requestsPerMonth: 1_000,
  inputTokens: 800,
  outputTokens: 200,
});

describe("form persistence", () => {
  it("restores exactly what was saved", () => {
    const lines = [filled(), { ...emptyDraft(1), provenance: { modelId: "missing" as const } }];
    const restored = parseSavedForm(serializeForm({ intakeText: "hello", lines }));
    expect(restored).toEqual({ version: 1, intakeText: "hello", lines });
  });

  it("ignores corrupt, old-version or tampered state instead of crashing", () => {
    expect(parseSavedForm(null)).toBeNull();
    expect(parseSavedForm("{not json")).toBeNull();
    expect(parseSavedForm(JSON.stringify({ version: 0, intakeText: "", lines: [] }))).toBeNull();
    const tampered = JSON.parse(serializeForm({ intakeText: "", lines: [filled()] }));
    tampered.lines[0].modelId = "not-a-model";
    expect(parseSavedForm(JSON.stringify(tampered))).toBeNull();
  });
});

describe("draft validation", () => {
  it("only lets a complete workload through to the engine", () => {
    expect(validateDrafts([filled()]).ok).toBe(true);
    const result = validateDrafts([filled(), emptyDraft(1)]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toEqual({});
    expect(result.errors[1].modelId).toBe("Choose a model");
    expect(result.errors[1].requestsPerMonth).toBeDefined();
  });

  it("rejects an empty workload", () => {
    expect(validateDrafts([]).ok).toBe(false);
  });
});

describe("rate limit", () => {
  it("allows the limit within a window and resets in the next one", async () => {
    const store = new MemoryCounterStore(() => 0);
    const hit = (now: number) => rateLimit(store, "ip", 2, 60, now);
    expect((await hit(1_000)).allowed).toBe(true);
    expect((await hit(2_000)).allowed).toBe(true);
    expect((await hit(3_000)).allowed).toBe(false);
    expect((await hit(61_000)).allowed).toBe(true);
  });
});
