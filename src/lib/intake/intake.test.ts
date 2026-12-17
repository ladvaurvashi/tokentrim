import { describe, expect, it, vi } from "vitest";
import { SpendCap } from "@/lib/guard/limits";
import { MemoryCounterStore } from "@/lib/guard/store";
import { intakeCost, intakeWorstCaseUsd } from "./cost";
import { readIntakeConfig } from "./provider";
import { INTAKE_SYSTEM_PROMPT } from "./prompt";
import { LlmTimeoutError, runIntake, type IntakeDeps, type LlmCallResult } from "./run";
import { validateIntakeOutput } from "./schema";

const s = <T>(value: T | null, source: "stated" | "inferred" = "stated") => ({ value, source });

/** The brief's own example, as a well-behaved model would return it. */
function goodOutput() {
  return {
    lines: [
      {
        label: "Support chatbot",
        modelMention: "GPT-4-class",
        modelId: s("gpt-4.1", "inferred"),
        requestsPerMonth: s(40_000),
        inputTokens: s(3_500, "inferred"),
        outputTokens: s(300, "inferred"),
        taskType: s("chat", "inferred"),
        quality: s(null),
        cachedPrefixShare: s(0.85, "inferred"),
        batchShare: s(0, "inferred"),
      },
      {
        label: "Nightly ticket tagging",
        modelMention: null,
        modelId: s(null),
        requestsPerMonth: s(200_000),
        inputTokens: s(null),
        outputTokens: s(10, "inferred"),
        taskType: s("classification", "inferred"),
        quality: s(null),
        cachedPrefixShare: s(null),
        batchShare: s(1, "inferred"),
      },
    ],
    unsupported: [],
  };
}

describe("LLM output validation", () => {
  it("accepts valid output and marks inferred, defaulted and missing fields", () => {
    const result = validateIntakeOutput(goodOutput());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const [chat, tagging] = result.lines;

    expect(chat.modelId).toBe("gpt-4.1");
    expect(chat.provenance.modelId).toBe("inferred");
    expect(chat.requestsPerMonth).toBe(40_000);
    expect(chat.provenance.requestsPerMonth).toBeUndefined(); // stated: no badge
    expect(chat.provenance.quality).toBe("default");

    expect(tagging.modelId).toBe("");
    expect(tagging.provenance.modelId).toBe("missing");
    // Input tokens not given: typical classification size, flagged as a default.
    expect(tagging.inputTokens).toBe(500);
    expect(tagging.provenance.inputTokens).toBe("default");
    // No prefix mentioned: never assume caching savings.
    expect(tagging.cachedPrefixShare).toBe(0);
  });

  it("rejects output with the wrong shape", () => {
    const wrongType = goodOutput();
    (wrongType.lines[0].requestsPerMonth as { value: unknown }).value = "40k";
    expect(validateIntakeOutput(wrongType)).toMatchObject({ ok: false, reason: "invalid_output" });

    const unknownTask = goodOutput();
    (unknownTask.lines[0].taskType as { value: unknown }).value = "translation";
    expect(validateIntakeOutput(unknownTask)).toMatchObject({ ok: false, reason: "invalid_output" });

    expect(validateIntakeOutput("not json at all")).toMatchObject({ ok: false });
    expect(validateIntakeOutput({ lines: "none" })).toMatchObject({ ok: false });
  });

  it("rejects a model id that isn't in the catalog", () => {
    const invented = goodOutput();
    (invented.lines[0].modelId as { value: unknown }).value = "gpt-9-ultra";
    expect(validateIntakeOutput(invented)).toMatchObject({ ok: false, reason: "invalid_output" });
  });

  it("drops out-of-range numbers instead of trusting them", () => {
    const out = goodOutput();
    out.lines[0].requestsPerMonth = s(-5);
    out.lines[0].inputTokens = s(50_000_000, "inferred");
    const result = validateIntakeOutput(out);
    if (!result.ok) throw new Error("expected ok");
    expect(result.lines[0].requestsPerMonth).toBeNull();
    expect(result.lines[0].provenance.requestsPerMonth).toBe("missing");
    expect(result.lines[0].inputTokens).toBe(1_500); // chat default
    expect(result.lines[0].provenance.inputTokens).toBe("default");
  });

  it("reads a share given as a percentage and flags it for review", () => {
    const out = goodOutput();
    out.lines[0].cachedPrefixShare = s(60);
    const result = validateIntakeOutput(out);
    if (!result.ok) throw new Error("expected ok");
    expect(result.lines[0].cachedPrefixShare).toBeCloseTo(0.6);
    expect(result.lines[0].provenance.cachedPrefixShare).toBe("inferred");
  });

  it("drops an invented line with neither a model nor a volume", () => {
    // Observed on gemini-3.5-flash-lite with prompt v1 for "What is the weather in Mumbai today?"
    const invented = {
      lines: [{ ...goodOutput().lines[1], label: "Weather check", modelId: s(null), requestsPerMonth: s(null) }],
      unsupported: [],
    };
    expect(validateIntakeOutput(invented)).toMatchObject({ ok: false, reason: "no_workload" });
    // A line with a volume but no model is still a real workload: keep it.
    const noModel = goodOutput();
    expect(validateIntakeOutput(noModel)).toMatchObject({ ok: true });
  });

  it("reports no workload when the description had none", () => {
    expect(validateIntakeOutput({ lines: [], unsupported: [] })).toMatchObject({
      ok: false,
      reason: "no_workload",
    });
  });
});

describe("intake fallback", () => {
  const usage = { inputTokens: 1_000, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 500 };

  function deps(llm: IntakeDeps["llm"], cap = 5): IntakeDeps & { store: MemoryCounterStore } {
    const store = new MemoryCounterStore();
    return {
      store,
      llm,
      spendCap: new SpendCap(store, cap),
      worstCaseUsd: 0.1,
      costOf: () => 0.01,
    };
  }

  it("returns a typed failure, never throws, when the LLM call fails", async () => {
    const down = vi.fn(async (): Promise<LlmCallResult> => {
      throw new Error("503 overloaded");
    });
    await expect(runIntake("support bot on gpt", deps(down))).resolves.toMatchObject({
      ok: false,
      reason: "llm_error",
    });
  });

  it("reports a timeout separately", async () => {
    const slow = async (): Promise<LlmCallResult> => {
      throw new LlmTimeoutError();
    };
    await expect(runIntake("support bot", deps(slow))).resolves.toMatchObject({ reason: "timeout" });
  });

  it("falls back when the model returns schema-invalid data or stops early", async () => {
    const garbage = async (): Promise<LlmCallResult> => ({ kind: "ok", output: { lines: 42 }, usage });
    await expect(runIntake("support bot", deps(garbage))).resolves.toMatchObject({
      reason: "invalid_output",
    });
    const cutOff = async (): Promise<LlmCallResult> => ({ kind: "incomplete", usage });
    await expect(runIntake("support bot", deps(cutOff))).resolves.toMatchObject({
      reason: "invalid_output",
    });
  });

  it("works with the AI turned off", async () => {
    await expect(runIntake("support bot", deps(null))).resolves.toMatchObject({ reason: "disabled" });
  });

  it("rejects empty and over-long input before spending anything", async () => {
    const llm = vi.fn(async (): Promise<LlmCallResult> => ({ kind: "ok", output: goodOutput(), usage }));
    await expect(runIntake("   ", deps(llm))).resolves.toMatchObject({ reason: "empty" });
    await expect(runIntake("x".repeat(2_001), deps(llm))).resolves.toMatchObject({ reason: "too_long" });
    expect(llm).not.toHaveBeenCalled();
  });

  it("refuses to call the LLM once the daily budget is used up", async () => {
    const llm = vi.fn(async (): Promise<LlmCallResult> => ({ kind: "ok", output: goodOutput(), usage }));
    // Cap $0.25, worst case $0.10 per call, each call really costs $0.01.
    const d = deps(llm, 0.25);
    d.costOf = () => 0.1; // pretend every call costs its worst case
    expect((await runIntake("a", d)).ok).toBe(true);
    expect((await runIntake("a", d)).ok).toBe(true);
    await expect(runIntake("a", d)).resolves.toMatchObject({ reason: "budget_exhausted" });
    expect(llm).toHaveBeenCalledTimes(2);
  });

  it("fails closed without calling the LLM when the budget store is down", async () => {
    const llm = vi.fn(async (): Promise<LlmCallResult> => ({ kind: "ok", output: goodOutput(), usage }));
    const down = { add: async () => Promise.reject(new Error("db down")) };
    const d = { ...deps(llm), spendCap: new SpendCap(down, 5) };
    await expect(runIntake("support bot", d)).resolves.toMatchObject({ ok: false, reason: "disabled" });
    expect(llm).not.toHaveBeenCalled();
  });

  it("still returns the result if recording the real cost fails afterwards", async () => {
    const llm = async (): Promise<LlmCallResult> => ({ kind: "ok", output: goodOutput(), usage });
    let calls = 0;
    // First add (the reservation) works; the second (the settle) fails.
    const flaky = { add: async () => (++calls === 1 ? 100 : Promise.reject(new Error("db blip"))) };
    const logError = vi.fn();
    const d = { ...deps(llm), spendCap: new SpendCap(flaky, 5), logError };
    await expect(runIntake("support bot", d)).resolves.toMatchObject({ ok: true });
    expect(logError).toHaveBeenCalledWith("spend_cap_settle_failed", expect.anything());
  });
});

describe("intake provider config", () => {
  it("defaults to Gemini's free tier and stays off without a key", () => {
    expect(readIntakeConfig({})).toEqual({ provider: "gemini", modelId: "gemini-3.5-flash-lite", apiKey: null });
    expect(readIntakeConfig({ GEMINI_API_KEY: "k" }).apiKey).toBe("k");
    // A Claude key alone doesn't turn on the Gemini intake.
    expect(readIntakeConfig({ ANTHROPIC_API_KEY: "k" }).apiKey).toBeNull();
  });

  it("can be switched off, or switched to Claude", () => {
    expect(readIntakeConfig({ GEMINI_API_KEY: "k", INTAKE_ENABLED: "false" }).apiKey).toBeNull();
    expect(readIntakeConfig({ INTAKE_PROVIDER: "anthropic", ANTHROPIC_API_KEY: "k" })).toEqual({
      provider: "anthropic",
      modelId: "claude-haiku-5-5",
      apiKey: "k",
    });
  });

  it("refuses a model that doesn't belong to the chosen provider", () => {
    expect(() => readIntakeConfig({ INTAKE_MODEL: "claude-opus-5-5" })).toThrow();
    expect(() => readIntakeConfig({ INTAKE_PROVIDER: "openai" })).toThrow();
  });
});

describe("spend cap", () => {
  it("settles a reservation down to the real cost", async () => {
    const store = new MemoryCounterStore();
    const cap = new SpendCap(store, 1);
    const r = await cap.reserve(0.6);
    if (!r.ok) throw new Error("expected reservation");
    // A second worst-case reservation would exceed $1...
    expect((await cap.reserve(0.6)).ok).toBe(false);
    // ...until the first call settles at its real cost of $0.05.
    await cap.settle(r.reservedMicros, 0.05);
    expect((await cap.reserve(0.6)).ok).toBe(true);
  });

  it("bounds a Gemini call well inside the daily cap", () => {
    // Free tier bills $0, but we count list price ($0.75 in / $3.75 out per 1M).
    const worst = intakeWorstCaseUsd("gemini-3.8-flash");
    expect(worst).toBeGreaterThan(0);
    expect(worst).toBeLessThan(0.05);
  });

  it("prices intake calls from the catalog and bounds the worst case", () => {
    // Opus 5.5: $4 in, $5 cache write, $0.20 cache read, $20 out per 1M.
    const cost = intakeCost("claude-opus-5-5", {
      inputTokens: 1_000,
      cacheWriteTokens: 0,
      cacheReadTokens: 2_000,
      outputTokens: 500,
    });
    expect(cost).toBeCloseTo((1_000 * 4 + 2_000 * 0.2 + 500 * 20) / 1e6, 10);
    // The worst case must cover the whole system prompt plus a max-length input.
    const worst = intakeWorstCaseUsd("claude-opus-5-5");
    expect(worst).toBeGreaterThan(((INTAKE_SYSTEM_PROMPT.length + 2_000) * 5) / 1e6);
    expect(worst).toBeLessThan(1); // at least five calls fit under a $5 cap
  });
});
