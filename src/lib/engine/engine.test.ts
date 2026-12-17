import { describe, expect, it } from "vitest";
import { MODELS, getModel } from "@/lib/domain/catalog";
import { PROVIDER_IDS, type WorkloadLine } from "@/lib/domain/types";
import { METERLINE_DISCOUNT, tierMeets } from "./assumptions";
import { LEVERS, applyBatch, applyCaching, listCost, planLine } from "./pipeline";
import { buildReport, verdictFor } from "./report";
import { planCost, segmentCost } from "./segment";

function line(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "l1",
    label: "test line",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    inputTokens: 2_000,
    outputTokens: 500,
    taskType: "chat",
    quality: "frontier",
    cachedPrefixShare: 0,
    batchShare: 0,
    ...overrides,
  };
}

describe("catalog", () => {
  it("covers six providers with a flagship and a small model each", () => {
    for (const provider of PROVIDER_IDS) {
      const models = MODELS.filter((m) => m.provider === provider && !m.legacy);
      expect(models.some((m) => m.sizeClass === "flagship"), provider).toBe(true);
      expect(models.some((m) => m.sizeClass === "small"), provider).toBe(true);
    }
  });
});

describe("current monthly cost", () => {
  it("prices input and output tokens from the per-1M list price", () => {
    // GPT-6.3 Astra: $8 in / $40 out per 1M.
    // 40k req * 2,000 in = 80M tokens * $8 = $640
    // 40k req *   500 out = 20M tokens * $40 = $800
    expect(listCost(line(), "gpt-6.3-astra")).toBeCloseTo(1440, 6);
  });

  it("sums several workload lines", () => {
    const report = buildReport([
      line({ id: "a" }),
      line({ id: "b", modelId: "claude-haiku-5-5", requestsPerMonth: 200_000, inputTokens: 300, outputTokens: 10 }),
    ]);
    // Haiku 5.5: 200k * 300 = 60M * $0.10 = $6; 200k * 10 = 2M * $0.50 = $1.
    expect(report.currentMonthly).toBeCloseTo(1440 + 7, 6);
  });
});

describe("model downgrade", () => {
  it("only recommends models whose tier meets the requirement", () => {
    for (const quality of ["frontier", "good_enough", "cheapest"] as const) {
      const l = line({ taskType: "classification", quality });
      const target = getModel(planLine(l).targetModelId);
      expect(tierMeets(target.tiers.classification, quality), quality).toBe(true);
    }
  });

  it("finds a cheaper frontier model when the user must stay frontier", () => {
    const plan = planLine(line({ quality: "frontier" }));
    expect(plan.targetModelId).not.toBe("gpt-6.3-astra");
    expect(getModel(plan.targetModelId).tiers.chat).toBe("frontier");
    expect(plan.contributions.downgrade).toBeGreaterThan(0);
  });

  it("never recommends a legacy model", () => {
    const plan = planLine(line({ modelId: "gpt-4o", quality: "cheapest" }));
    expect(getModel(plan.targetModelId).legacy).toBe(false);
  });
});

describe("prompt caching", () => {
  it("uses the provider's cache write and read prices", () => {
    // Claude Sonnet 5.5: input $2, 5-min write $2.50, read $0.10, output $10.
    // 100k req, 4,000 input tokens, 50% prefix => 2,000-token prefix (>= 512 minimum).
    // Writes = one per 5-min window = 30*24*12 = 8,640; reads = 91,360.
    //   writes: 8,640 * 2,000 * 2.50  =  43,200,000
    //   reads: 91,360 * 2,000 * 0.10  =  18,272,000
    //   fresh: 100k * 2,000 * 2.00    = 400,000,000
    //   output: 100k * 100 * 10       = 100,000,000
    // total = 561,472,000 / 1M = $561.472
    const l = line({
      modelId: "claude-sonnet-5-5",
      requestsPerMonth: 100_000,
      inputTokens: 4_000,
      outputTokens: 100,
      cachedPrefixShare: 0.5,
    });
    const cost = segmentCost(l, { modelId: "claude-sonnet-5-5", share: 1, cache: true, batch: false });
    expect(cost).toBeCloseTo(561.472, 6);
  });

  it("does not cache a prefix shorter than the provider minimum", () => {
    // Claude Haiku 4.5 needs a 4,096-token prefix; this one is 2,000.
    const l = line({ modelId: "claude-haiku-4-5", inputTokens: 4_000, cachedPrefixShare: 0.5 });
    const plan = applyCaching(l, [{ modelId: "claude-haiku-4-5", share: 1, cache: false, batch: false }]);
    expect(plan[0].cache).toBe(false);
  });

  it("skips caching when traffic is too sparse for the cache to stay warm", () => {
    // 1,000 req/month is far less than one request per 5-min window, so every
    // request would pay Anthropic's 1.25x write price. Caching must be refused.
    const l = line({
      modelId: "claude-sonnet-5-5",
      requestsPerMonth: 1_000,
      inputTokens: 4_000,
      cachedPrefixShare: 0.9,
    });
    const plan = applyCaching(l, [{ modelId: "claude-sonnet-5-5", share: 1, cache: false, batch: false }]);
    expect(plan[0].cache).toBe(false);
  });
});

describe("batch pricing", () => {
  it("moves only the deferrable share to batch prices", () => {
    // Ministral 3 (3B) is the cheapest classification model, so no downgrade or
    // routing happens and it has no caching. Mistral batch is 50% off.
    // 50% of traffic deferrable => half the traffic at half price => 75% of list.
    const l = line({ modelId: "ministral-3-3b-25-12", quality: "cheapest", taskType: "classification", batchShare: 0.5 });
    const plan = planLine(l);
    expect(plan.targetModelId).toBe("ministral-3-3b-25-12");
    expect(plan.stages.afterBatch).toBeCloseTo(plan.stages.baseline * 0.75, 6);
  });

  it("never stacks batch with caching where the provider forbids it (Groq)", () => {
    const l = line({
      modelId: "openai/gpt-oss-120b",
      taskType: "classification",
      quality: "cheapest",
      requestsPerMonth: 500_000,
      inputTokens: 5_000,
      cachedPrefixShare: 0.8,
      batchShare: 1,
    });
    const plan = planLine(l);
    for (const s of plan.segments.filter((x) => x.modelId === "openai/gpt-oss-120b" && x.batch)) {
      expect(s.cache).toBe(false);
    }
  });

  it("leaves batch savings at zero for a provider with no batch API (DeepSeek)", () => {
    const l = line({ modelId: "deepseek-flash", batchShare: 1 });
    const before = [{ modelId: "deepseek-flash", share: 1, cache: false, batch: false }];
    const after = applyBatch(l, before);
    expect(after).toEqual(before);
    expect(planCost(l, after)).toBe(planCost(l, before));
  });
});

describe("levers do not double-count", () => {
  const l = line({
    modelId: "gpt-6.3-astra",
    taskType: "rag",
    quality: "good_enough",
    requestsPerMonth: 200_000,
    inputTokens: 6_000,
    outputTokens: 400,
    cachedPrefixShare: 0.7,
    batchShare: 0.3,
  });
  const plan = planLine(l);

  it("lever contributions sum exactly to baseline minus final cost", () => {
    const sum = LEVERS.reduce((s, lever) => s + plan.contributions[lever], 0);
    expect(sum).toBeCloseTo(plan.stages.baseline - plan.stages.withMeterline, 6);
  });

  it("claims caching savings on the recommended model, not the replaced one", () => {
    expect(plan.targetModelId).not.toBe(l.modelId);
    // Naive: cache savings computed on the model we are replacing.
    const astra = (cache: boolean) => planCost(l, [{ modelId: l.modelId, share: 1, cache, batch: false }]);
    const naiveCacheSaving = astra(false) - astra(true);
    expect(plan.contributions.caching).toBeLessThan(naiveCacheSaving);
  });

  it("is smaller than adding up each lever measured alone against the baseline", () => {
    const baseline = plan.stages.baseline;
    const alone = (p: { modelId: string; cache: boolean; batch: boolean }[]) =>
      baseline - planCost(l, p.map((s) => ({ ...s, share: 1 })));
    const independentSum =
      plan.contributions.downgrade +
      alone([{ modelId: l.modelId, cache: true, batch: false }]) +
      (baseline -
        planCost(l, [
          { modelId: l.modelId, share: 1 - l.batchShare, cache: false, batch: false },
          { modelId: l.modelId, share: l.batchShare, cache: false, batch: true },
        ]));
    const pipelineTotal = plan.stages.baseline - plan.stages.afterBatch;
    expect(pipelineTotal).toBeLessThan(independentSum);
    expect(pipelineTotal).toBeLessThan(baseline);
  });

  it("applies the Meterline discount to the optimised bill only", () => {
    expect(plan.contributions.meterline).toBeCloseTo(plan.stages.afterBatch * METERLINE_DISCOUNT, 6);
  });

  it("never produces a negative lever contribution", () => {
    for (const lever of LEVERS) expect(plan.contributions[lever]).toBeGreaterThanOrEqual(0);
  });
});

describe("honest results", () => {
  it("reports zero savings for an already-efficient line instead of inventing some", () => {
    const l = line({
      modelId: "ministral-3-3b-25-12",
      taskType: "classification",
      quality: "cheapest",
      requestsPerMonth: 10_000,
      inputTokens: 200,
      outputTokens: 5,
    });
    const report = buildReport([l]);
    expect(report.monthlySavings).toBeCloseTo(0, 9);
    expect(report.verdict).toBe("low");
    expect(report.lines[0].plan.targetModelId).toBe(l.modelId);
  });

  it("applies the $50 and $1,000 verdict thresholds", () => {
    expect(verdictFor(10_000, 1_500)).toBe("high");
    expect(verdictFor(10_000, 600)).toBe("medium");
    expect(verdictFor(500, 40)).toBe("low");
    // $60 saved on a $5,000 bill is under 5%: call it efficient.
    expect(verdictFor(5_000, 60)).toBe("low");
  });

  it("offers at most three alternatives, cheapest first", () => {
    const report = buildReport([line({ quality: "good_enough" })]);
    const alts = report.lines[0].alternatives;
    expect(alts.length).toBeLessThanOrEqual(3);
    for (let i = 1; i < alts.length; i++) {
      expect(alts[i].monthlyCost).toBeGreaterThanOrEqual(alts[i - 1].monthlyCost);
    }
  });
});
